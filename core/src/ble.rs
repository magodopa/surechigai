use std::collections::VecDeque;

use crate::engine::Received;
use crate::store::REENCOUNTER_SECS;

/// 1回の Write / Notify で送る断片の大きさの上限(ネイティブが伝える最大値がこれより大きくても超えない)
pub const MAX_BLE_CHUNK: u32 = 512;
/// 失敗してから再試行するまでの秒数
pub const RETRY_DELAY_SECS: u32 = 30;
/// 同じ相手に続けてこの回数失敗したら再試行をやめる
pub const MAX_FAILURES: u32 = 3;
/// `Connected` からこの秒数たっても終わらなければ切断する
pub const CONNECT_TIMEOUT_SECS: u32 = 10;
/// 交換に成功した相手へ再接続しない秒数。履歴の再会判定(REENCOUNTER_SECS)に合わせている
/// が、別の方針なので定数は分けた
pub const RECONNECT_COOLDOWN_SECS: u64 = REENCOUNTER_SECS;

/// ネイティブが core に伝える BLE の出来事。peer はネイティブが付ける相手の識別子で、
/// central 役と peripheral 役で重ならないようにする(例: `p:` と `c:` の接頭辞)
#[derive(Debug, Clone, PartialEq, uniffi::Enum)]
pub enum BleEvent {
    /// central: 相手を見つけた
    Discovered { peer: String },
    /// central: 接続できた
    Connected { peer: String },
    /// central: 接続に失敗した
    ConnectFailed { peer: String },
    /// central: キャラクタリスティックを見つけ、Notify の購読と MTU の確定が済んだ。max_write_len は1回で書ける最大バイト数
    Ready { peer: String, max_write_len: u32 },
    /// central: Write の応答を受けた
    WriteDone { peer: String },
    /// central: Write が失敗した
    WriteFailed { peer: String },
    /// peripheral: 相手が Notify を購読した。max_notify_len は1回で送れる最大バイト数
    Subscribed { peer: String, max_notify_len: u32 },
    /// peripheral: Notify を1つ送り終えた(次を送ってよい)
    NotifySent { peer: String },
    /// どちらの役でも: 断片を受け取った(central は Notify、peripheral は Write)
    ChunkReceived { peer: String, chunk: Vec<u8> },
    /// どちらの役でも: 切断された、または購読が解除された
    Disconnected { peer: String },
    /// `ScheduleTick` で頼んだ時間がたった。時間切れの確認に使う
    Tick,
    /// Bluetooth が使えなくなった。OS がすべての接続を切るので、`Disconnected` は送らなくてよい
    BluetoothOff,
    /// Bluetooth が使えるようになった
    BluetoothOn,
}

impl BleEvent {
    /// 出来事の相手。`Tick` と Bluetooth の切り替えにはない
    pub fn peer(&self) -> Option<&str> {
        match self {
            Self::Discovered { peer }
            | Self::Connected { peer }
            | Self::ConnectFailed { peer }
            | Self::Ready { peer, .. }
            | Self::WriteDone { peer }
            | Self::WriteFailed { peer }
            | Self::Subscribed { peer, .. }
            | Self::NotifySent { peer }
            | Self::ChunkReceived { peer, .. }
            | Self::Disconnected { peer } => Some(peer),
            Self::Tick | Self::BluetoothOff | Self::BluetoothOn => None,
        }
    }
}

/// core がネイティブに頼む、次にやること
#[derive(Debug, Clone, PartialEq, uniffi::Enum)]
pub enum BleAction {
    /// delay_secs 秒待ってから接続する。iOS は `CBConnectPeripheralOptionStartDelayKey` に渡して
    /// 背面でも OS に待たせ、Android は自分で待ってから接続する
    Connect {
        peer: String,
        delay_secs: u32,
    },
    Write {
        peer: String,
        chunk: Vec<u8>,
    },
    Notify {
        peer: String,
        chunk: Vec<u8>,
    },
    Disconnect {
        peer: String,
    },
    /// カードがそろった。画面への通知用
    Received {
        card: Received,
    },
    /// after_secs 秒後に `BleEvent::Tick` を送る
    ScheduleTick {
        after_secs: u32,
    },
    /// 広告とスキャンを始め直す(GATT サーバーの登録もやり直す)。`BluetoothOn` のときに、
    /// ON の設定なら返す。ネイティブはこれまでの接続や購読の状態を捨てて、最初から始める
    StartRadio,
}

/// 1つの相手との接続の状態。`Connect` を返してから、成功するか再試行をやめるまで残る
/// (peripheral は `Subscribed` から `Disconnected` まで)
#[derive(Default)]
pub struct Link {
    /// 自分が接続した側(切断も自分が行う)
    pub central: bool,
    /// まだ送っていない自分のカードの断片
    pub pending: VecDeque<Vec<u8>>,
    pub wrote_all: bool,
    pub received: bool,
    /// この相手に続けて失敗した回数
    pub failures: u32,
    /// `Connected` を受けた時刻。時間切れで切断を頼んだら None に戻す
    pub connected_at: Option<u64>,
    /// 時間切れや書き込みの失敗で切断を頼んだ。`Disconnected` まで送受信の出来事を無視する
    pub closing: bool,
}

impl Link {
    pub fn new_central(failures: u32) -> Self {
        Self {
            central: true,
            failures,
            ..Self::default()
        }
    }

    /// 自分のカードを書き終え、相手のカードも届いた
    pub fn done(&self) -> bool {
        self.wrote_all && self.received
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::{Engine, generate_secret_key};

    fn engine(name: &str, icon_len: usize) -> Engine {
        let e = Engine::new(generate_secret_key(), None).unwrap();
        e.set_profile(name.into(), "よろしく".into(), vec![7; icon_len])
            .unwrap();
        e
    }

    fn peer(s: &str) -> String {
        s.into()
    }

    fn discovered() -> BleEvent {
        BleEvent::Discovered { peer: peer("p:B") }
    }

    /// 2つの Engine をつなぐ。0 が central(A)、1 が peripheral(B)
    struct Pair {
        engines: [Engine; 2],
        mtu: u32,
        queue: VecDeque<(usize, BleEvent)>,
        log: Vec<(usize, BleAction)>,
        writes: usize,
    }

    /// 各 Engine から見た相手の peer
    const PEERS: [&str; 2] = ["c:A", "p:B"];

    impl Pair {
        fn new(a: Engine, b: Engine, mtu: u32) -> Self {
            Self {
                engines: [a, b],
                mtu,
                queue: VecDeque::new(),
                log: vec![],
                writes: 0,
            }
        }

        /// A が B を見つけたところから始め、max_writes 回目より後の Write は届けない
        fn run(&mut self, max_writes: usize) {
            self.writes = 0;
            self.queue.push_back((0, discovered()));
            self.pump(max_writes);
        }

        fn pump(&mut self, max_writes: usize) {
            while let Some((who, event)) = self.queue.pop_front() {
                for action in self.engines[who].on_event(event.clone(), 1000).unwrap() {
                    self.log.push((who, action.clone()));
                    self.apply(who, action, max_writes);
                }
            }
        }

        /// who のアクションを、相手と who 自身への出来事に変えて並べる
        fn apply(&mut self, who: usize, action: BleAction, max_writes: usize) {
            let (to_other, to_who) = (peer(PEERS[who]), peer(PEERS[1 - who]));
            let other = 1 - who;
            let events = match action {
                BleAction::Connect { .. } => vec![
                    (
                        who,
                        BleEvent::Connected {
                            peer: to_who.clone(),
                        },
                    ),
                    (
                        who,
                        BleEvent::Ready {
                            peer: to_who,
                            max_write_len: self.mtu,
                        },
                    ),
                    (
                        other,
                        BleEvent::Subscribed {
                            peer: to_other,
                            max_notify_len: self.mtu,
                        },
                    ),
                ],
                BleAction::Write { chunk, .. } if self.writes < max_writes => {
                    self.writes += 1;
                    vec![
                        (
                            other,
                            BleEvent::ChunkReceived {
                                peer: to_other,
                                chunk,
                            },
                        ),
                        (who, BleEvent::WriteDone { peer: to_who }),
                    ]
                }
                BleAction::Notify { chunk, .. } => vec![
                    (
                        other,
                        BleEvent::ChunkReceived {
                            peer: to_other,
                            chunk,
                        },
                    ),
                    (who, BleEvent::NotifySent { peer: to_who }),
                ],
                BleAction::Disconnect { .. } => vec![
                    (
                        0,
                        BleEvent::Disconnected {
                            peer: peer(PEERS[1]),
                        },
                    ),
                    (
                        1,
                        BleEvent::Disconnected {
                            peer: peer(PEERS[0]),
                        },
                    ),
                ],
                _ => vec![],
            };
            self.queue.extend(events);
        }

        fn received(&self, who: usize) -> Vec<&Received> {
            self.log
                .iter()
                .filter_map(|(w, a)| match a {
                    BleAction::Received { card } if *w == who => Some(card),
                    _ => None,
                })
                .collect()
        }

        fn disconnected_by(&self, who: usize) -> bool {
            self.log
                .iter()
                .any(|(w, a)| *w == who && matches!(a, BleAction::Disconnect { .. }))
        }
    }

    #[test]
    fn full_exchange_delivers_both_cards_and_central_disconnects() {
        let (a, b) = (engine("あ", 500), engine("い", 500));
        assert!(a.outgoing_chunks(100).unwrap().len() > 1);
        let mut pair = Pair::new(a, b, 100);
        pair.run(usize::MAX);

        let [got_a, got_b] = [pair.received(0), pair.received(1)];
        assert_eq!((got_a.len(), got_b.len()), (1, 1));
        assert_eq!(got_a[0].name, "い");
        assert_eq!(got_b[0].name, "あ");
        assert_eq!(got_b[0].public_key, pair.engines[0].public_key());
        assert_eq!(pair.engines[0].history().unwrap().len(), 1);
        assert_eq!(pair.engines[1].history().unwrap().len(), 1);
        assert!(pair.disconnected_by(0));
        assert!(!pair.disconnected_by(1));
    }

    fn connect(delay_secs: u32) -> Vec<BleAction> {
        vec![BleAction::Connect {
            peer: peer("p:B"),
            delay_secs,
        }]
    }

    fn event(e: &Engine, event: BleEvent, now: u64) -> Vec<BleAction> {
        e.on_event(event, now).unwrap()
    }

    fn connect_failed() -> BleEvent {
        BleEvent::ConnectFailed { peer: peer("p:B") }
    }

    #[test]
    fn failure_is_retried_after_delay_and_discovered_is_ignored_meanwhile() {
        let a = engine("あ", 10);
        assert_eq!(event(&a, discovered(), 0), connect(0));
        assert_eq!(event(&a, discovered(), 0), vec![]);
        assert_eq!(event(&a, connect_failed(), 1), connect(RETRY_DELAY_SECS));
        assert_eq!(event(&a, discovered(), 2), vec![]);
    }

    #[test]
    fn retry_stops_after_three_failures_and_discovered_starts_over() {
        let a = engine("あ", 10);
        event(&a, discovered(), 0);
        for _ in 1..MAX_FAILURES {
            assert_eq!(event(&a, connect_failed(), 1), connect(RETRY_DELAY_SECS));
        }
        assert_eq!(event(&a, connect_failed(), 1), vec![]);
        assert_eq!(event(&a, discovered(), 2), connect(0));
    }

    #[test]
    fn succeeded_peer_is_ignored_until_cooldown_passes() {
        let mut pair = Pair::new(engine("あ", 10), engine("い", 10), 100);
        pair.run(usize::MAX);
        assert!(pair.disconnected_by(0));
        let a = &pair.engines[0];
        let cooldown = RECONNECT_COOLDOWN_SECS;
        assert_eq!(event(a, discovered(), 1000 + cooldown - 1), vec![]);
        assert_eq!(event(a, discovered(), 1000 + cooldown), connect(0));
    }

    #[test]
    fn tick_disconnects_after_timeout_then_retries() {
        let a = engine("あ", 10);
        event(&a, discovered(), 100);
        let connected = BleEvent::Connected { peer: peer("p:B") };
        assert_eq!(
            event(&a, connected, 100),
            vec![BleAction::ScheduleTick {
                after_secs: CONNECT_TIMEOUT_SECS
            }]
        );
        assert_eq!(event(&a, BleEvent::Tick, 109), vec![]);
        let disconnect = vec![BleAction::Disconnect { peer: peer("p:B") }];
        assert_eq!(event(&a, BleEvent::Tick, 110), disconnect);
        // 切断を頼んだ後は繰り返さない
        assert_eq!(event(&a, BleEvent::Tick, 111), vec![]);
        let disconnected = BleEvent::Disconnected { peer: peer("p:B") };
        assert_eq!(event(&a, disconnected, 111), connect(RETRY_DELAY_SECS));
    }

    #[test]
    fn events_after_timeout_only_disconnect() {
        let a = engine("あ", 10);
        event(&a, discovered(), 100);
        event(&a, BleEvent::Connected { peer: peer("p:B") }, 100);
        let ready = || BleEvent::Ready {
            peer: peer("p:B"),
            max_write_len: 20,
        };
        // 時間切れと同時に届いた Ready にも、遅れて届いた出来事にも送信を頼まない
        let disconnect = vec![BleAction::Disconnect { peer: peer("p:B") }];
        assert_eq!(event(&a, ready(), 110), disconnect);
        assert_eq!(event(&a, ready(), 111), vec![]);
        let write_done = BleEvent::WriteDone { peer: peer("p:B") };
        assert_eq!(event(&a, write_done, 111), vec![]);
        let disconnected = BleEvent::Disconnected { peer: peer("p:B") };
        assert_eq!(event(&a, disconnected, 112), connect(RETRY_DELAY_SECS));
    }

    #[test]
    fn tick_does_not_cut_completed_connection() {
        let (a, b) = (engine("あ", 10), engine("い", 10));
        event(&a, discovered(), 0);
        event(&a, BleEvent::Connected { peer: peer("p:B") }, 0);
        let ready = BleEvent::Ready {
            peer: peer("p:B"),
            max_write_len: 512,
        };
        assert!(matches!(event(&a, ready, 0)[..], [BleAction::Write { .. }]));
        event(&a, BleEvent::WriteDone { peer: peer("p:B") }, 1);
        let chunk = b.outgoing_chunks(512).unwrap().remove(0);
        let received = BleEvent::ChunkReceived {
            peer: peer("p:B"),
            chunk,
        };
        assert!(matches!(
            event(&a, received, 2)[..],
            [BleAction::Received { .. }, BleAction::Disconnect { .. }]
        ));
        assert_eq!(event(&a, BleEvent::Tick, 100), vec![]);
    }

    #[test]
    fn disconnect_drops_partial_card_and_reconnect_restarts() {
        let mut pair = Pair::new(engine("あ", 500), engine("い", 500), 100);
        let chunks = pair.engines[0].outgoing_chunks(100).unwrap();
        // A の Write を最後の1つ手前までで止める
        pair.run(chunks.len() - 1);
        assert!(pair.received(1).is_empty());
        let mut retry = vec![];
        for (who, p) in [(0, "p:B"), (1, "c:A")] {
            let disconnected = BleEvent::Disconnected { peer: peer(p) };
            retry.extend(event(&pair.engines[who], disconnected, 1000));
        }
        assert_eq!(retry, connect(RETRY_DELAY_SECS));
        // 切断前の分が残っていれば、最後の1つで完成してしまう
        let last = BleEvent::ChunkReceived {
            peer: peer("c:A"),
            chunk: chunks.last().unwrap().clone(),
        };
        assert_eq!(pair.engines[1].on_event(last, 1000).unwrap(), vec![]);
        pair.engines[1]
            .on_event(BleEvent::Disconnected { peer: peer("c:A") }, 1000)
            .unwrap();

        // 再試行の Connect をネイティブが実行したものとして続ける
        pair.log.clear();
        pair.writes = 0;
        pair.apply(0, retry.remove(0), usize::MAX);
        pair.pump(usize::MAX);
        assert_eq!(pair.received(0).len(), 1);
        assert_eq!(pair.received(1).len(), 1);
        assert!(pair.disconnected_by(0));
    }

    #[test]
    fn write_failure_and_missing_profile_disconnect() {
        let disconnect = vec![BleAction::Disconnect { peer: peer("p:B") }];
        let ready = BleEvent::Ready {
            peer: peer("p:B"),
            max_write_len: 100,
        };

        let a = engine("あ", 10);
        a.on_event(discovered(), 0).unwrap();
        assert!(matches!(
            a.on_event(ready.clone(), 0).unwrap()[..],
            [BleAction::Write { .. }]
        ));
        let failed = BleEvent::WriteFailed { peer: peer("p:B") };
        assert_eq!(a.on_event(failed, 0).unwrap(), disconnect);

        let no_profile = Engine::new(generate_secret_key(), None).unwrap();
        no_profile.on_event(discovered(), 0).unwrap();
        assert_eq!(no_profile.on_event(ready, 0).unwrap(), disconnect);
    }

    #[test]
    fn bluetooth_off_discards_links_partial_cards_and_failures() {
        let (a, b) = (engine("あ", 10), engine("い", 500));
        let mut chunks = b.outgoing_chunks(100).unwrap();
        let last = chunks.pop().unwrap();
        let received = |chunk| BleEvent::ChunkReceived {
            peer: peer("p:B"),
            chunk,
        };
        event(&a, discovered(), 0);
        event(&a, connect_failed(), 0);
        event(&a, connect_failed(), 0);
        for chunk in chunks {
            assert_eq!(event(&a, received(chunk), 0), vec![]);
        }
        let subscribed = BleEvent::Subscribed {
            peer: peer("c:X"),
            max_notify_len: 100,
        };
        assert!(!event(&a, subscribed, 0).is_empty());
        event(&a, BleEvent::Connected { peer: peer("p:B") }, 0);

        // 時間切れを過ぎていても、OS が切った接続に切断を頼まない
        let t = u64::from(CONNECT_TIMEOUT_SECS) + 1;
        assert_eq!(event(&a, BleEvent::BluetoothOff, t), vec![]);
        // 送信待ちの断片は残っていない
        let sent = BleEvent::NotifySent { peer: peer("c:X") };
        assert_eq!(event(&a, sent, t), vec![]);
        assert_eq!(event(&a, discovered(), t), connect(0));
        // 残りを送っても完成しない
        assert_eq!(event(&a, received(last), t), vec![]);
        // 失敗の回数が残っていれば、ここで3回目になり再試行されない
        assert_eq!(event(&a, connect_failed(), t), connect(RETRY_DELAY_SECS));
    }

    #[test]
    fn succeeded_peer_stays_ignored_across_bluetooth_toggle() {
        let mut pair = Pair::new(engine("あ", 10), engine("い", 10), 100);
        pair.run(usize::MAX);
        let a = &pair.engines[0];
        event(a, BleEvent::BluetoothOff, 1001);
        event(a, BleEvent::BluetoothOn, 1002);
        assert_eq!(event(a, discovered(), 1003), vec![]);
    }

    #[test]
    fn bluetooth_on_starts_radio_only_when_enabled() {
        let a = engine("あ", 10);
        a.set_enabled(true).unwrap();
        assert_eq!(
            event(&a, BleEvent::BluetoothOn, 0),
            vec![BleAction::StartRadio]
        );
        a.set_enabled(false).unwrap();
        assert_eq!(event(&a, BleEvent::BluetoothOn, 0), vec![]);
    }

    #[test]
    fn chunks_never_exceed_512_bytes() {
        let mut pair = Pair::new(engine("あ", 3000), engine("い", 3000), 100_000);
        pair.run(usize::MAX);
        let sizes: Vec<usize> = pair
            .log
            .iter()
            .filter_map(|(_, a)| match a {
                BleAction::Write { chunk, .. } | BleAction::Notify { chunk, .. } => {
                    Some(chunk.len())
                }
                _ => None,
            })
            .collect();
        assert_eq!(sizes.iter().max(), Some(&(MAX_BLE_CHUNK as usize)));
        assert_eq!(pair.received(0).len(), 1);
    }
}
