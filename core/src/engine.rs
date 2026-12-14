use std::collections::HashMap;
use std::sync::Mutex;

use ed25519_dalek::SigningKey;

use crate::card::{self, Card};
use crate::chunk::{self, Reassembler};

/// 同じ相手を「新しいすれ違い」として扱い直すまでの秒数
pub const REENCOUNTER_SECS: u64 = 6 * 60 * 60;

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
    // ponytail: 完了しない相手の分は残る。長時間動かすなら古いものを捨てる
    assembling: HashMap<String, Reassembler>,
    last_seen: HashMap<[u8; 32], u64>,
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

    pub fn set_profile(&self, name: String, message: String, icon: Vec<u8>) {
        self.state.lock().unwrap().profile = Some(Card {
            name,
            message,
            icon,
        });
    }

    /// 自分のカードを MTU 以内の断片にして返す
    pub fn outgoing_chunks(&self, mtu: u32) -> Result<Vec<Vec<u8>>, EngineError> {
        let mtu = usize::try_from(mtu).map_err(|_| EngineError::InvalidChunk)?;
        if mtu <= chunk::HEADER_LEN {
            return Err(EngineError::InvalidChunk);
        }
        let s = self.state.lock().unwrap();
        let profile = s.profile.as_ref().ok_or(EngineError::NoProfile)?;
        Ok(chunk::split(&card::encode(profile, &s.key), mtu))
    }

    /// 相手(peer: 端末の識別子)から届いた断片を渡す。カードがそろい署名が通れば Some
    pub fn receive_chunk(
        &self,
        peer: String,
        chunk: Vec<u8>,
        now_secs: u64,
    ) -> Result<Option<Received>, EngineError> {
        let mut s = self.state.lock().unwrap();
        let pushed = s.assembling.entry(peer.clone()).or_default().push(&chunk);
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

    fn engine(name: &str) -> Engine {
        let e = Engine::new(generate_secret_key()).unwrap();
        e.set_profile(name.into(), "よろしく".into(), vec![7; 500]);
        e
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
}
