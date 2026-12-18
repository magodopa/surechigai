use std::collections::VecDeque;

use crate::engine::Received;

/// 1回の Write / Notify で送る断片の大きさの上限(ネイティブが伝える最大値がこれより大きくても超えない)
pub const MAX_BLE_CHUNK: u32 = 512;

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
}

/// core がネイティブに頼む、次にやること
#[derive(Debug, Clone, PartialEq, uniffi::Enum)]
pub enum BleAction {
    Connect {
        peer: String,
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
}

/// 1つの相手との接続の状態。`Connect` を返してから `Disconnected` まで(peripheral は `Subscribed` から)残る
#[derive(Default)]
pub struct Link {
    /// 自分が接続した側(切断も自分が行う)
    pub central: bool,
    /// まだ送っていない自分のカードの断片
    pub pending: VecDeque<Vec<u8>>,
    pub wrote_all: bool,
    pub received: bool,
}

impl Link {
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

    #[test]
    fn discovered_is_ignored_while_connecting() {
        let a = engine("あ", 10);
        let connect = vec![BleAction::Connect { peer: peer("p:B") }];
        assert_eq!(a.on_event(discovered(), 0).unwrap(), connect);
        assert_eq!(a.on_event(discovered(), 0).unwrap(), vec![]);
        a.on_event(BleEvent::Disconnected { peer: peer("p:B") }, 0)
            .unwrap();
        assert_eq!(a.on_event(discovered(), 0).unwrap(), connect);
        // 接続に失敗したときも、次に見つけたら接続し直す
        a.on_event(BleEvent::ConnectFailed { peer: peer("p:B") }, 0)
            .unwrap();
        assert_eq!(a.on_event(discovered(), 0).unwrap(), connect);
    }

    #[test]
    fn disconnect_drops_partial_card_and_reconnect_restarts() {
        let mut pair = Pair::new(engine("あ", 500), engine("い", 500), 100);
        let chunks = pair.engines[0].outgoing_chunks(100).unwrap();
        // A の Write を最後の1つ手前までで止める
        pair.run(chunks.len() - 1);
        assert!(pair.received(1).is_empty());
        for (who, p) in [(0, "p:B"), (1, "c:A")] {
            pair.engines[who]
                .on_event(BleEvent::Disconnected { peer: peer(p) }, 1000)
                .unwrap();
        }
        // 切断前の分が残っていれば、最後の1つで完成してしまう
        let last = BleEvent::ChunkReceived {
            peer: peer("c:A"),
            chunk: chunks.last().unwrap().clone(),
        };
        assert_eq!(pair.engines[1].on_event(last, 1000).unwrap(), vec![]);
        pair.engines[1]
            .on_event(BleEvent::Disconnected { peer: peer("c:A") }, 1000)
            .unwrap();

        pair.log.clear();
        pair.run(usize::MAX);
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
