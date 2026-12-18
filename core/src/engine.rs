use std::collections::{HashMap, VecDeque};
use std::sync::Mutex;

use ed25519_dalek::SigningKey;

use crate::ble::{
    BleAction, BleEvent, CONNECT_TIMEOUT_SECS, Link, MAX_BLE_CHUNK, MAX_FAILURES,
    RECONNECT_COOLDOWN_SECS, RETRY_DELAY_SECS,
};
use crate::card::{self, Card, CardError};
use crate::chunk::{self, Reassembler};
use crate::ingredient;
use crate::library::game::Game;
pub use crate::store::REENCOUNTER_SECS;
use crate::store::{Delivery, HistoryEntry, Store, StoreError};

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
    // Kotlin の例外の message と衝突するので reason にしている
    #[error("storage error: {reason}")]
    Storage { reason: String },
}

impl From<StoreError> for EngineError {
    fn from(e: StoreError) -> Self {
        Self::Storage {
            reason: e.to_string(),
        }
    }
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
    store: Store,
    assembling: HashMap<String, Assembly>,
    links: HashMap<String, Link>,
    /// 交換に成功した相手と、`Disconnect` を頼んだ時刻
    succeeded: HashMap<String, u64>,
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
    /// db_path が None ならメモリ上に保存する(終了すると消える)
    #[uniffi::constructor(default(db_path = None))]
    pub fn new(secret_key: Vec<u8>, db_path: Option<String>) -> Result<Self, EngineError> {
        let bytes: [u8; 32] = secret_key.try_into().map_err(|_| EngineError::InvalidKey)?;
        Ok(Self {
            state: Mutex::new(State {
                key: SigningKey::from_bytes(&bytes),
                store: Store::open(db_path.as_deref())?,
                assembling: HashMap::new(),
                links: HashMap::new(),
                succeeded: HashMap::new(),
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
        let s = self.state.lock().unwrap();
        if card::encode(&card, &s.key).len() > chunk::MAX_DATA_LEN {
            return Err(EngineError::CardTooLarge);
        }
        Ok(s.store.set_profile(&card)?)
    }

    pub fn profile(&self) -> Result<Option<Card>, EngineError> {
        Ok(self.state.lock().unwrap().store.profile()?)
    }

    pub fn set_enabled(&self, enabled: bool) -> Result<(), EngineError> {
        Ok(self.state.lock().unwrap().store.set_enabled(enabled)?)
    }

    pub fn enabled(&self) -> Result<bool, EngineError> {
        Ok(self.state.lock().unwrap().store.enabled()?)
    }

    /// すれ違い履歴。最終受信が新しい順
    pub fn history(&self) -> Result<Vec<HistoryEntry>, EngineError> {
        Ok(self.state.lock().unwrap().store.history()?)
    }

    /// 新しくすれ違った相手が届けてくれた材料。届いた順
    pub fn deliveries(&self) -> Result<Vec<Delivery>, EngineError> {
        Ok(self.state.lock().unwrap().store.deliveries()?)
    }

    /// まだ一度も保存していなければ None
    pub fn load_game(&self) -> Result<Option<String>, EngineError> {
        Ok(self.state.lock().unwrap().store.game_state()?)
    }

    /// ミニゲームの状態を丸ごと上書きする。中身の JSON は画面が決める
    pub fn save_game(&self, json: String) -> Result<(), EngineError> {
        Ok(self.state.lock().unwrap().store.set_game_state(&json)?)
    }

    /// 切断した相手の未完成のカードを捨てる
    pub fn drop_peer(&self, peer: String) {
        self.state.lock().unwrap().assembling.remove(&peer);
    }

    /// 自分のカードを MTU 以内の断片にして返す
    pub fn outgoing_chunks(&self, mtu: u32) -> Result<Vec<Vec<u8>>, EngineError> {
        let mtu = usize::try_from(mtu).map_err(|_| EngineError::InvalidChunk)?;
        self.state.lock().unwrap().outgoing_chunks(mtu)
    }

    /// 相手(peer: 端末の識別子)から届いた断片を渡す。カードがそろい署名が通れば Some
    pub fn receive_chunk(
        &self,
        peer: String,
        chunk: Vec<u8>,
        now_secs: u64,
    ) -> Result<Option<Received>, EngineError> {
        self.state
            .lock()
            .unwrap()
            .receive_chunk(&peer, &chunk, now_secs)
    }

    /// BLE の出来事を受け取り、ネイティブが次にやることを返す。接続や送信の判断はここで行い、
    /// core は BLE を操作せずタイマーも持たない。peer は central 役と peripheral 役で重ならない文字列にすること
    pub fn on_event(&self, event: BleEvent, now_secs: u64) -> Result<Vec<BleAction>, EngineError> {
        self.state.lock().unwrap().on_event(event, now_secs)
    }
}

/// 書庫のゲーム。履歴を見るので、session.rs などから使う
impl Engine {
    /// 書庫のゲームを now まで進めてから f に渡し、保存する。まだ始めていなければ新しく作る
    pub fn with_library<T>(
        &self,
        now_secs: u64,
        f: impl FnOnce(&mut Game, &[HistoryEntry]) -> T,
    ) -> Result<T, EngineError> {
        let s = self.state.lock().unwrap();
        let (mut game, people) = match s.advanced_library(now_secs)? {
            Some(found) => found,
            None => {
                let people = s.store.history()?;
                (Game::new(rand::random(), &people, now_secs), people)
            }
        };
        let result = f(&mut game, &people);
        s.store.set_library_game(&game)?;
        Ok(result)
    }

    /// 始めていれば、保存せずに now まで進めた写しを f に渡す。始めていなければ None
    pub fn peek_library<T>(
        &self,
        now_secs: u64,
        f: impl FnOnce(&mut Game, &[HistoryEntry]) -> T,
    ) -> Result<Option<T>, EngineError> {
        let s = self.state.lock().unwrap();
        Ok(s.advanced_library(now_secs)?
            .map(|(mut game, people)| f(&mut game, &people)))
    }
}

impl State {
    /// 始めていれば、now まで進めたゲームと履歴を返す(保存はしない)
    fn advanced_library(
        &self,
        now_secs: u64,
    ) -> Result<Option<(Game, Vec<HistoryEntry>)>, EngineError> {
        let Some(mut game) = self.store.library_game()? else {
            return Ok(None);
        };
        let people = self.store.history()?;
        game.advance(&people, now_secs);
        Ok(Some((game, people)))
    }

    fn outgoing_chunks(&self, mtu: usize) -> Result<Vec<Vec<u8>>, EngineError> {
        if mtu <= chunk::HEADER_LEN {
            return Err(EngineError::InvalidChunk);
        }
        let profile = self.store.profile()?.ok_or(EngineError::NoProfile)?;
        chunk::split(&card::encode(&profile, &self.key), mtu).map_err(|_| EngineError::CardTooLarge)
    }

    fn receive_chunk(
        &mut self,
        peer: &str,
        chunk: &[u8],
        now_secs: u64,
    ) -> Result<Option<Received>, EngineError> {
        // 時計が戻っても残り続けないよう abs_diff で比べる
        self.assembling
            .retain(|_, a| now_secs.abs_diff(a.last_chunk_secs) < INCOMPLETE_CARD_TIMEOUT_SECS);
        let assembly = self
            .assembling
            .entry(peer.to_string())
            .or_insert_with(|| Assembly {
                reassembler: Reassembler::new(),
                last_chunk_secs: now_secs,
            });
        assembly.last_chunk_secs = now_secs;
        let pushed = assembly.reassembler.push(chunk);
        let bytes = match pushed {
            Ok(None) => return Ok(None),
            Ok(Some(bytes)) => bytes,
            Err(_) => {
                self.assembling.remove(peer);
                return Err(EngineError::InvalidChunk);
            }
        };
        self.assembling.remove(peer);
        let (card, public_key) = card::decode(&bytes).map_err(|_| EngineError::InvalidCard)?;
        // 記録すると最後に会った時刻が変わり、それまでの手伝いを計算できなくなるので、先にゲームを進める。
        // ゲームの保存が壊れていても、すれちがいの記録は止めない
        if let Ok(Some((game, _))) = self.advanced_library(now_secs) {
            let _ = self.store.set_library_game(&game);
        }
        let is_new = self.store.record_encounter(
            &public_key,
            &card,
            ingredient::pick_ingredient(),
            now_secs,
        )?;
        Ok(Some(Received {
            name: card.name,
            message: card.message,
            icon: card.icon,
            public_key: public_key.to_vec(),
            is_new,
        }))
    }

    /// 自分のカードを断片にする。送れない(プロフィール未設定、大きすぎるなど)なら None。保存の失敗だけ Err
    fn sendable_chunks(&self, max_len: u32) -> Result<Option<VecDeque<Vec<u8>>>, EngineError> {
        match self.outgoing_chunks(max_len.min(MAX_BLE_CHUNK) as usize) {
            Ok(chunks) => Ok(Some(chunks.into())),
            Err(e @ EngineError::Storage { .. }) => Err(e),
            Err(_) => Ok(None),
        }
    }

    fn next_chunk(&mut self, peer: &str) -> Option<Vec<u8>> {
        self.links.get_mut(peer)?.pending.pop_front()
    }

    /// 時間切れの接続の切断を頼み、再接続しない期間を過ぎた記録を捨ててから、出来事を処理する
    fn on_event(&mut self, event: BleEvent, now_secs: u64) -> Result<Vec<BleAction>, EngineError> {
        // 時計が戻ったときは記録を残す(早く再接続しないほうに倒す)
        self.succeeded
            .retain(|_, t| now_secs.saturating_sub(*t) < RECONNECT_COOLDOWN_SECS);
        // Bluetooth が切れたら OS が接続をすべて切るので、時間切れの切断は頼まない
        let mut actions = if event == BleEvent::BluetoothOff {
            vec![]
        } else {
            self.expire_links(now_secs)
        };
        actions.extend(self.handle(event, now_secs)?);
        Ok(actions)
    }

    fn expire_links(&mut self, now_secs: u64) -> Vec<BleAction> {
        let timeout = u64::from(CONNECT_TIMEOUT_SECS);
        let mut actions = vec![];
        for (peer, link) in self.links.iter_mut().filter(|(_, l)| !l.done()) {
            match link.connected_at {
                // 時計が戻ったら、そこから数え直す
                Some(t) if now_secs < t => link.connected_at = Some(now_secs),
                Some(t) if now_secs - t >= timeout => {
                    link.connected_at = None;
                    link.closing = true;
                    actions.push(BleAction::Disconnect { peer: peer.clone() });
                }
                _ => {}
            }
        }
        actions
    }

    /// 自分が接続した相手との接続が終わった。交換が済んでいなければ失敗として再試行を頼む
    fn central_ended(&mut self, peer: String) -> Vec<BleAction> {
        let Some(link) = self.links.remove(&peer) else {
            return vec![];
        };
        let failures = link.failures + 1;
        if !link.central || link.done() || failures >= MAX_FAILURES {
            return vec![];
        }
        self.links.insert(peer.clone(), Link::new_central(failures));
        vec![BleAction::Connect {
            peer,
            delay_secs: RETRY_DELAY_SECS,
        }]
    }

    /// 交換が済んでいれば成功した時刻を記録して切断を頼む
    fn disconnect_if_done(&mut self, peer: String, now_secs: u64) -> Vec<BleAction> {
        if !self.links.get(&peer).is_some_and(Link::done) {
            return vec![];
        }
        self.succeeded.insert(peer.clone(), now_secs);
        vec![BleAction::Disconnect { peer }]
    }

    fn handle(&mut self, event: BleEvent, now_secs: u64) -> Result<Vec<BleAction>, EngineError> {
        let closing = event
            .peer()
            .and_then(|p| self.links.get(p))
            .is_some_and(|l| l.closing);
        let ends_link = matches!(
            event,
            BleEvent::Disconnected { .. } | BleEvent::ConnectFailed { .. }
        );
        if closing && !ends_link {
            return Ok(vec![]);
        }
        Ok(match event {
            BleEvent::Discovered { peer } => {
                if self.links.contains_key(&peer) || self.succeeded.contains_key(&peer) {
                    vec![]
                } else {
                    self.links.insert(peer.clone(), Link::new_central(0));
                    vec![BleAction::Connect {
                        peer,
                        delay_secs: 0,
                    }]
                }
            }
            BleEvent::Connected { peer } => match self.links.get_mut(&peer) {
                Some(link) => {
                    link.connected_at = Some(now_secs);
                    vec![BleAction::ScheduleTick {
                        after_secs: CONNECT_TIMEOUT_SECS,
                    }]
                }
                None => vec![],
            },
            BleEvent::Tick => vec![],
            // 接続や失敗の回数は捨てるが、成功の記録は残す(切り替えても同じ相手に再接続しない)
            BleEvent::BluetoothOff => {
                self.links.clear();
                self.assembling.clear();
                vec![]
            }
            BleEvent::BluetoothOn if self.store.enabled()? => vec![BleAction::StartRadio],
            BleEvent::BluetoothOn => vec![],
            BleEvent::ConnectFailed { peer } => self.central_ended(peer),
            BleEvent::Ready {
                peer,
                max_write_len,
            } => {
                let Some(chunks) = self.sendable_chunks(max_write_len)? else {
                    return Ok(vec![BleAction::Disconnect { peer }]);
                };
                if let Some(link) = self.links.get_mut(&peer) {
                    link.pending = chunks;
                }
                let chunk = self.next_chunk(&peer);
                chunk
                    .map(|chunk| BleAction::Write { peer, chunk })
                    .into_iter()
                    .collect()
            }
            BleEvent::WriteDone { peer } => {
                let Some(link) = self.links.get_mut(&peer) else {
                    return Ok(vec![]);
                };
                match link.pending.pop_front() {
                    Some(chunk) => vec![BleAction::Write { peer, chunk }],
                    None => {
                        link.wrote_all = true;
                        self.disconnect_if_done(peer, now_secs)
                    }
                }
            }
            BleEvent::WriteFailed { peer } => {
                if let Some(link) = self.links.get_mut(&peer) {
                    link.closing = true;
                }
                vec![BleAction::Disconnect { peer }]
            }
            BleEvent::Subscribed {
                peer,
                max_notify_len,
            } => {
                // 送れないときは何もしない(切断は central がする)
                let Some(pending) = self.sendable_chunks(max_notify_len)? else {
                    return Ok(vec![]);
                };
                self.links.insert(
                    peer.clone(),
                    Link {
                        pending,
                        ..Link::default()
                    },
                );
                let chunk = self.next_chunk(&peer);
                chunk
                    .map(|chunk| BleAction::Notify { peer, chunk })
                    .into_iter()
                    .collect()
            }
            BleEvent::NotifySent { peer } => {
                let chunk = self.next_chunk(&peer);
                chunk
                    .map(|chunk| BleAction::Notify { peer, chunk })
                    .into_iter()
                    .collect()
            }
            BleEvent::ChunkReceived { peer, chunk } => {
                let central = self.links.get(&peer).is_some_and(|l| l.central);
                let card = match self.receive_chunk(&peer, &chunk, now_secs) {
                    Ok(None) => return Ok(vec![]),
                    Ok(Some(card)) => card,
                    Err(e @ EngineError::Storage { .. }) => return Err(e),
                    Err(_) if central => return Ok(vec![BleAction::Disconnect { peer }]),
                    Err(_) => return Ok(vec![]),
                };
                let mut actions = vec![BleAction::Received { card }];
                if let Some(link) = self.links.get_mut(&peer).filter(|l| l.central) {
                    link.received = true;
                    actions.extend(self.disconnect_if_done(peer, now_secs));
                }
                actions
            }
            BleEvent::Disconnected { peer } => {
                self.assembling.remove(&peer);
                self.central_ended(peer)
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::card::{MAX_MESSAGE_CHARS, MAX_NAME_CHARS};

    fn engine(name: &str) -> Engine {
        let e = Engine::new(generate_secret_key(), None).unwrap();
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
        let e = Engine::new(generate_secret_key(), None).unwrap();
        assert!(matches!(
            e.outgoing_chunks(100),
            Err(EngineError::NoProfile)
        ));
    }

    #[test]
    fn rejects_bad_key_and_garbage_chunk() {
        assert!(matches!(
            Engine::new(vec![1, 2, 3], None),
            Err(EngineError::InvalidKey)
        ));
        let e = engine("あ");
        assert!(matches!(
            e.receive_chunk("x".into(), vec![0], 0),
            Err(EngineError::InvalidChunk)
        ));
    }

    #[test]
    fn profile_enabled_history_survive_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir
            .path()
            .join("surechigai.db")
            .to_str()
            .unwrap()
            .to_string();
        let key = generate_secret_key();
        let a = engine("あ");
        let b = Engine::new(key.clone(), Some(path.clone())).unwrap();
        assert!(!b.enabled().unwrap());
        b.set_profile("い".into(), "やあ".into(), vec![1, 2])
            .unwrap();
        b.set_enabled(true).unwrap();
        assert!(send(&a, &b, 1000).unwrap().is_new);
        drop(b);

        let b = Engine::new(key, Some(path)).unwrap();
        assert_eq!(
            b.profile().unwrap(),
            Some(Card {
                name: "い".into(),
                message: "やあ".into(),
                icon: vec![1, 2]
            })
        );
        assert!(b.enabled().unwrap());
        let history = b.history().unwrap();
        assert_eq!(history.len(), 1);
        assert_eq!(history[0].public_key, a.public_key());
        assert_eq!(history[0].name, "あ");
        assert_eq!((history[0].last_seen_secs, history[0].count), (1000, 1));
        // 再起動をまたいでも再会判定は続く
        assert!(!send(&a, &b, 1001).unwrap().is_new);
        assert_eq!(b.history().unwrap()[0].count, 1);
    }

    #[test]
    fn count_increases_only_after_window_from_last_receive() {
        let (a, b) = (engine("あ"), engine("い"));
        let step = REENCOUNTER_SECS - 1;
        let counted = |b: &Engine| {
            let h = b.history().unwrap();
            (h[0].first_seen_secs, h[0].last_seen_secs, h[0].count)
        };
        assert!(send(&a, &b, 1000).unwrap().is_new);
        assert!(!send(&a, &b, 1000 + step).unwrap().is_new);
        assert_eq!(counted(&b), (1000, 1000 + step, 1));
        // 初回からは6時間以上だが、最後の受信からは1秒足りない
        assert!(!send(&a, &b, 1000 + 2 * step).unwrap().is_new);
        assert_eq!(counted(&b).2, 1);
        // 最後の受信からちょうど6時間
        assert!(
            send(&a, &b, 1000 + 2 * step + REENCOUNTER_SECS)
                .unwrap()
                .is_new
        );
        assert_eq!(counted(&b), (1000, 1000 + 2 * step + REENCOUNTER_SECS, 2));
    }

    #[test]
    fn clock_going_back_is_not_new() {
        let (a, b) = (engine("あ"), engine("い"));
        send(&a, &b, 1000).unwrap();
        assert!(!send(&a, &b, 10).unwrap().is_new);
        assert_eq!(b.history().unwrap()[0].count, 1);
    }

    #[test]
    fn new_encounter_delivers_one_ingredient_from_the_catalog() {
        let (a, b) = (engine("あ"), engine("い"));
        send(&a, &b, 1000).unwrap();
        send(&a, &b, 1001).unwrap();
        let deliveries = b.deliveries().unwrap();
        assert_eq!(deliveries.len(), 1);
        assert_eq!(deliveries[0].public_key, a.public_key());
        assert_eq!(deliveries[0].received_at_secs, 1000);
        assert!(
            ingredient::INGREDIENTS
                .iter()
                .any(|(id, _)| *id == deliveries[0].ingredient)
        );
    }

    #[test]
    fn game_state_survives_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir
            .path()
            .join("surechigai.db")
            .to_str()
            .unwrap()
            .to_string();
        let key = generate_secret_key();
        let e = Engine::new(key.clone(), Some(path.clone())).unwrap();
        assert_eq!(e.load_game().unwrap(), None);
        e.save_game("{}".into()).unwrap();
        drop(e);
        let e = Engine::new(key, Some(path)).unwrap();
        assert_eq!(e.load_game().unwrap().as_deref(), Some("{}"));
    }

    #[test]
    fn library_advances_for_each_visit_while_away() {
        let (a, b) = (engine("あ"), engine("い"));
        b.with_library(0, |_, _| ()).unwrap();
        send(&a, &b, 1000).unwrap();
        // 1回目の手伝いが終わった少しあとに、同じ人がもう一度来る
        let second = 1000 + REENCOUNTER_SECS + 100;
        send(&a, &b, second).unwrap();
        // 休憩室なしの上限は12時間。1.1 は会った1人ぶんの全体の倍率
        let limit = 12 * 60 * 60;
        let helped = REENCOUNTER_SECS + (limit - second);
        let checked = b
            .peek_library(limit, |game, _| game.checked)
            .unwrap()
            .unwrap();
        assert!((checked - 1.1 * helped as f64).abs() < 1e-6, "{checked}");
    }

    #[test]
    fn library_is_not_created_by_encounters() {
        let (a, b) = (engine("あ"), engine("い"));
        send(&a, &b, 1000).unwrap();
        assert!(b.peek_library(2000, |_, _| ()).unwrap().is_none());
    }

    #[test]
    fn broken_library_does_not_stop_encounters() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("surechigai.db");
        let b = Engine::new(generate_secret_key(), path.to_str().map(String::from)).unwrap();
        rusqlite::Connection::open(&path)
            .unwrap()
            .execute("INSERT INTO library_game (id, state) VALUES (1, x'ff')", [])
            .unwrap();
        send(&engine("あ"), &b, 1000).unwrap();
        assert_eq!(b.history().unwrap().len(), 1);
    }

    #[test]
    fn library_continues_after_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir
            .path()
            .join("surechigai.db")
            .to_str()
            .unwrap()
            .to_string();
        let key = generate_secret_key();
        let b = Engine::new(key.clone(), Some(path.clone())).unwrap();
        b.with_library(0, |game, _| game.add_books(10.0)).unwrap();
        drop(b);

        let b = Engine::new(key, Some(path)).unwrap();
        let shiori = b.peek_library(0, |game, _| game.shiori).unwrap();
        assert_eq!(shiori, Some(10.0));
    }

    #[test]
    fn history_is_newest_first() {
        let (a, c, b) = (engine("あ"), engine("う"), engine("い"));
        send(&a, &b, 1000).unwrap();
        send(&c, &b, 2000).unwrap();
        let names: Vec<_> = b.history().unwrap().into_iter().map(|e| e.name).collect();
        assert_eq!(names, vec!["う", "あ"]);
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
        assert_eq!(e.profile().unwrap().unwrap().icon.len(), max);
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
        let kept = e.profile().unwrap().unwrap();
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
        assert!(b.history().unwrap().is_empty());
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
