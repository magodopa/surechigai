use std::collections::HashMap;
use std::sync::Mutex;

use ed25519_dalek::SigningKey;

use crate::card::{self, Card, CardError};
use crate::chunk::{self, Reassembler};

/// 同じ相手を「新しいすれ違い」として扱い直すまでの秒数
pub const REENCOUNTER_SECS: u64 = 6 * 60 * 60;
/// 最後の断片からこの秒数以上たった未完成のカードは捨てる
pub const INCOMPLETE_CARD_TIMEOUT_SECS: u64 = 30;

#[derive(Debug, thiserror::Error, uniffi::Error)]
pub enum EngineError {
    #[error("profile is not set")]
    NoProfile,
    #[error("invalid secret key")]
    InvalidKey,
    #[error("invalid chunk")]
    InvalidChunk,
    #[error("invalid card")]
    InvalidCard,
    #[error("name is too long")]
    NameTooLong,
    #[error("message is too long")]
    MessageTooLong,
    #[error("card is too large")]
    CardTooLarge,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
pub struct Received {
    pub name: String,
    pub message: String,
    pub icon: Vec<u8>,
    pub public_key: Vec<u8>,
    /// REENCOUNTER_SECS 以内に同じ相手から受け取っていなければ true
    pub is_new: bool,
}

#[derive(uniffi::Object)]
pub struct Engine {
    state: Mutex<State>,
}

struct State {
    key: SigningKey,
    profile: Option<Card>,
    assembling: HashMap<String, Assembly>,
    last_seen: HashMap<[u8; 32], u64>,
}

/// 組み立て中のカード。last_chunk_secs は最後に断片を受け取った時刻
struct Assembly {
    reassembler: Reassembler,
    last_chunk_secs: u64,
}

/// 端末の秘密鍵(32バイト)を新規生成する。呼び出し側が安全に保管する
#[uniffi::export]
pub fn generate_secret_key() -> Vec<u8> {
    rand::random::<[u8; 32]>().to_vec()
}

#[uniffi::export]
impl Engine {
    #[uniffi::constructor]
    pub fn new(secret_key: Vec<u8>) -> Result<Self, EngineError> {
        let bytes: [u8; 32] = secret_key.try_into().map_err(|_| EngineError::InvalidKey)?;
        Ok(Self {
            state: Mutex::new(State {
                key: SigningKey::from_bytes(&bytes),
                profile: None,
                assembling: HashMap::new(),
                last_seen: HashMap::new(),
            }),
        })
    }

    pub fn public_key(&self) -> Vec<u8> {
        self.state
            .lock()
            .unwrap()
            .key
            .verifying_key()
            .to_bytes()
            .to_vec()
    }

    /// 上限を超えるか、署名して符号化した後の大きさが上限を超えるカードは保存せず、前のプロフィールを残す
    pub fn set_profile(
        &self,
        name: String,
        message: String,
        icon: Vec<u8>,
    ) -> Result<(), EngineError> {
        let card = Card {
            name,
            message,
            icon,
        };
        card::validate(&card).map_err(|e| match e {
            CardError::NameTooLong => EngineError::NameTooLong,
            CardError::MessageTooLong => EngineError::MessageTooLong,
            _ => EngineError::InvalidCard,
        })?;
        let mut s = self.state.lock().unwrap();
        if card::encode(&card, &s.key).len() > chunk::MAX_DATA_LEN {
            return Err(EngineError::CardTooLarge);
        }
        s.profile = Some(card);
        Ok(())
    }

    /// 切断した相手の未完成のカードを捨てる
    pub fn drop_peer(&self, peer: String) {
        self.state.lock().unwrap().assembling.remove(&peer);
    }

    /// 自分のカードを MTU 以内の断片にして返す
    pub fn outgoing_chunks(&self, mtu: u32) -> Result<Vec<Vec<u8>>, EngineError> {
        let mtu = usize::try_from(mtu).map_err(|_| EngineError::InvalidChunk)?;
        if mtu <= chunk::HEADER_LEN {
            return Err(EngineError::InvalidChunk);
        }
        let s = self.state.lock().unwrap();
        let profile = s.profile.as_ref().ok_or(EngineError::NoProfile)?;
        chunk::split(&card::encode(profile, &s.key), mtu).map_err(|_| EngineError::CardTooLarge)
    }

    /// 相手(peer: 端末の識別子)から届いた断片を渡す。カードがそろい署名が通れば Some
    pub fn receive_chunk(
        &self,
        peer: String,
        chunk: Vec<u8>,
        now_secs: u64,
    ) -> Result<Option<Received>, EngineError> {
        let mut s = self.state.lock().unwrap();
        // 時計が戻っても残り続けないよう abs_diff で比べる
        s.assembling
            .retain(|_, a| now_secs.abs_diff(a.last_chunk_secs) < INCOMPLETE_CARD_TIMEOUT_SECS);
        let assembly = s
            .assembling
            .entry(peer.clone())
            .or_insert_with(|| Assembly {
                reassembler: Reassembler::new(),
                last_chunk_secs: now_secs,
            });
        assembly.last_chunk_secs = now_secs;
        let pushed = assembly.reassembler.push(&chunk);
        let bytes = match pushed {
            Ok(None) => return Ok(None),
            Ok(Some(bytes)) => bytes,
            Err(_) => {
                s.assembling.remove(&peer);
                return Err(EngineError::InvalidChunk);
            }
        };
        s.assembling.remove(&peer);
        let (card, public_key) = card::decode(&bytes).map_err(|_| EngineError::InvalidCard)?;
        let is_new = s
            .last_seen
            .insert(public_key, now_secs)
            .is_none_or(|t| now_secs.saturating_sub(t) >= REENCOUNTER_SECS);
        Ok(Some(Received {
            name: card.name,
            message: card.message,
            icon: card.icon,
            public_key: public_key.to_vec(),
            is_new,
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::card::{MAX_MESSAGE_CHARS, MAX_NAME_CHARS};

    fn engine(name: &str) -> Engine {
        let e = Engine::new(generate_secret_key()).unwrap();
        e.set_profile(name.into(), "よろしく".into(), vec![7; 500])
            .unwrap();
        e
    }

    /// カードを符号化した長さがちょうど MAX_DATA_LEN になるアイコンの大きさ
    fn icon_len_for_max_card(key: &SigningKey) -> usize {
        let card_with = |icon_len| Card {
            name: "あ".into(),
            message: "よろしく".into(),
            icon: vec![0; icon_len],
        };
        // アイコンが1バイト増えると符号化後も1バイト増える(256B〜64KBの範囲)
        let probe = 16_000;
        let len = card::encode(&card_with(probe), key).len();
        assert_eq!(card::encode(&card_with(probe + 1), key).len(), len + 1);
        probe + chunk::MAX_DATA_LEN - len
    }

    fn feed_all(e: &Engine, peer: &str, chunks: Vec<Vec<u8>>, now: u64) -> Option<Received> {
        chunks
            .into_iter()
            .filter_map(|c| e.receive_chunk(peer.into(), c, now).unwrap())
            .next()
    }

    /// a の全断片を b に流し、完成した結果を返す
    fn send(a: &Engine, b: &Engine, now: u64) -> Option<Received> {
        a.outgoing_chunks(100)
            .unwrap()
            .into_iter()
            .filter_map(|c| b.receive_chunk("peer-a".into(), c, now).unwrap())
            .next()
    }

    #[test]
    fn exchange_delivers_profile_and_sender_key() {
        let (a, b) = (engine("あ"), engine("い"));
        let got = send(&a, &b, 1000).unwrap();
        assert_eq!(got.name, "あ");
        assert_eq!(got.icon, vec![7; 500]);
        assert_eq!(got.public_key, a.public_key());
        assert!(got.is_new);
    }

    #[test]
    fn same_peer_is_not_new_until_window_passes() {
        let (a, b) = (engine("あ"), engine("い"));
        assert!(send(&a, &b, 1000).unwrap().is_new);
        assert!(!send(&a, &b, 1000 + REENCOUNTER_SECS - 1).unwrap().is_new);
        assert!(send(&a, &b, 1000 + REENCOUNTER_SECS * 2).unwrap().is_new);
    }

    #[test]
    fn interleaved_peers_do_not_mix() {
        let (a, c, b) = (engine("あ"), engine("う"), engine("い"));
        let (ca, cc) = (
            a.outgoing_chunks(100).unwrap(),
            c.outgoing_chunks(100).unwrap(),
        );
        let mut names = vec![];
        for (x, y) in ca.into_iter().zip(cc) {
            names.extend(b.receive_chunk("a".into(), x, 0).unwrap().map(|r| r.name));
            names.extend(b.receive_chunk("c".into(), y, 0).unwrap().map(|r| r.name));
        }
        names.sort();
        assert_eq!(names, vec!["あ", "う"]);
    }

    #[test]
    fn outgoing_requires_profile() {
        let e = Engine::new(generate_secret_key()).unwrap();
        assert!(matches!(
            e.outgoing_chunks(100),
            Err(EngineError::NoProfile)
        ));
    }

    #[test]
    fn rejects_bad_key_and_garbage_chunk() {
        assert!(matches!(
            Engine::new(vec![1, 2, 3]),
            Err(EngineError::InvalidKey)
        ));
        let e = engine("あ");
        assert!(matches!(
            e.receive_chunk("x".into(), vec![0], 0),
            Err(EngineError::InvalidChunk)
        ));
    }

    #[test]
    fn profile_size_limit_is_inclusive_and_keeps_previous() {
        let e = engine("あ");
        let max = icon_len_for_max_card(&e.state.lock().unwrap().key);
        e.set_profile("あ".into(), "よろしく".into(), vec![0; max])
            .unwrap();
        assert!(matches!(
            e.set_profile("あ".into(), "よろしく".into(), vec![9; max + 1]),
            Err(EngineError::CardTooLarge)
        ));
        let s = e.state.lock().unwrap();
        assert_eq!(s.profile.as_ref().unwrap().icon.len(), max);
    }

    #[test]
    fn profile_text_limits_count_chars() {
        let e = engine("あ");
        let set = |name: usize, message: usize| {
            e.set_profile("あ".repeat(name), "い".repeat(message), vec![])
        };
        set(MAX_NAME_CHARS, MAX_MESSAGE_CHARS).unwrap();
        assert!(matches!(
            set(MAX_NAME_CHARS + 1, 0),
            Err(EngineError::NameTooLong)
        ));
        assert!(matches!(
            set(0, MAX_MESSAGE_CHARS + 1),
            Err(EngineError::MessageTooLong)
        ));
        let s = e.state.lock().unwrap();
        let kept = s.profile.as_ref().unwrap();
        assert_eq!(
            (kept.name.chars().count(), kept.message.chars().count()),
            (MAX_NAME_CHARS, MAX_MESSAGE_CHARS)
        );
    }

    #[test]
    fn received_text_over_limit_is_invalid_card() {
        let b = engine("い");
        let key = SigningKey::from_bytes(&[5; 32]);
        for (name, message) in [(MAX_NAME_CHARS + 1, 0), (0, MAX_MESSAGE_CHARS + 1)] {
            let card = Card {
                name: "あ".repeat(name),
                message: "い".repeat(message),
                icon: vec![],
            };
            let chunks = chunk::split(&card::encode(&card, &key), 100).unwrap();
            let results: Vec<_> = chunks
                .into_iter()
                .map(|c| b.receive_chunk("p".into(), c, 0))
                .collect();
            assert!(matches!(
                results.last(),
                Some(Err(EngineError::InvalidCard))
            ));
        }
        assert!(b.state.lock().unwrap().last_seen.is_empty());
    }

    #[test]
    fn too_many_chunks_is_invalid_chunk() {
        let b = engine("い");
        let [hi, lo] = (chunk::MAX_CHUNKS as u16 + 1).to_be_bytes();
        assert!(matches!(
            b.receive_chunk("p".into(), vec![0, 0, hi, lo, 0], 0),
            Err(EngineError::InvalidChunk)
        ));
    }

    #[test]
    fn outgoing_rejects_card_needing_too_many_chunks() {
        let a = engine("あ");
        a.set_profile("あ".into(), "".into(), vec![0; chunk::MAX_CHUNKS])
            .unwrap();
        assert!(matches!(
            a.outgoing_chunks(chunk::HEADER_LEN as u32 + 1),
            Err(EngineError::CardTooLarge)
        ));
    }

    #[test]
    fn drop_peer_discards_partial_card() {
        let (a, b) = (engine("あ"), engine("い"));
        let mut chunks = a.outgoing_chunks(100).unwrap();
        let last = chunks.pop().unwrap();
        for c in chunks.clone() {
            assert!(b.receive_chunk("p".into(), c, 0).unwrap().is_none());
        }
        b.drop_peer("p".into());
        assert!(
            b.receive_chunk("p".into(), last.clone(), 0)
                .unwrap()
                .is_none()
        );
        b.drop_peer("p".into());
        chunks.push(last);
        assert!(feed_all(&b, "p", chunks, 0).is_some());
    }

    #[test]
    fn incomplete_card_expires_after_30_secs_from_last_chunk() {
        let (a, b) = (engine("あ"), engine("い"));
        let all = a.outgoing_chunks(100).unwrap();
        let (last, rest) = all.split_last().unwrap();
        for (peer, wait, completes) in [("x", 29, true), ("y", 30, false)] {
            feed_all(&b, peer, rest.to_vec(), 100);
            let got = b
                .receive_chunk(peer.into(), last.clone(), 100 + wait)
                .unwrap();
            assert_eq!(got.is_some(), completes);
        }
    }

    #[test]
    fn incomplete_card_expires_when_clock_goes_back() {
        let (a, b) = (engine("あ"), engine("い"));
        let all = a.outgoing_chunks(100).unwrap();
        let (last, rest) = all.split_last().unwrap();
        feed_all(&b, "p", rest.to_vec(), 1000);
        assert!(
            b.receive_chunk("p".into(), last.clone(), 1000 - 30)
                .unwrap()
                .is_none()
        );
    }
}
