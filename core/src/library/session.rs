//! Engine から呼ぶ、書庫のゲームの入り口。できない操作は何も起こさず、今の状態を返す。
//! 画面を開いて呼ぶものは、すべて mark_opened で「画面を開いている」ことを記録する

use super::game::{Game, Volume};
use super::report::{self, AwayReport};
use super::rules::{Facility, Tool};
use super::view::{self, LibraryOpened, LibraryState, LibraryTapped, LibraryUpdate, hex};
use crate::engine::{Engine, EngineError};
use crate::store::HistoryEntry;

impl Engine {
    /// ゲームを開いたとき。留守の報告を出したときだけ、すれちがいの知らせもそこに入れる
    pub fn library_open(&self, now: u64) -> Result<LibraryOpened, EngineError> {
        self.with_library(now, |game, people| {
            // advance は opened_at を変えないので、渡された時点の値が進める前のもの
            let opened_at = game.opened_at;
            let since = game.mark_opened(now);
            let away = report::away_report(game, people, now, opened_at, &since);
            if away.is_some() {
                report::mark_told(game, people);
            }
            LibraryOpened {
                state: view::state(game, people, now),
                away,
            }
        })
    }

    /// 1秒ごとの読み直し
    pub fn library_state(&self, now: u64) -> Result<LibraryUpdate, EngineError> {
        // ponytail: 毎秒の読み直しでも毎回保存する。書き込みが重ければ、変わったときだけにまとめる
        self.with_library(now, |game, people| {
            game.mark_opened(now);
            let met = report::unannounced(game, people, now);
            if met.is_some() {
                report::mark_told(game, people);
            }
            LibraryUpdate {
                state: view::state(game, people, now),
                met,
            }
        })
    }

    /// 画面を開かずに留守の進みだけを見る。何も保存しない。まだ始めていなければ None
    pub fn library_away(&self, now: u64) -> Result<Option<AwayReport>, EngineError> {
        let away = self.peek_library(now, |game, people| {
            report::away_report(game, people, now, game.opened_at, &game.since_opened)
        })?;
        Ok(away.flatten())
    }

    pub fn library_tap(&self, count: u32, now: u64) -> Result<LibraryTapped, EngineError> {
        self.with_library(now, |game, people| {
            game.mark_opened(now);
            let finds = game.tap(people, now, count);
            LibraryTapped {
                state: view::state(game, people, now),
                finds,
            }
        })
    }

    pub fn library_buy_tool(&self, tool: Tool, now: u64) -> Result<LibraryState, EngineError> {
        self.act(now, |game, people| {
            game.buy_tool(tool, people);
        })
    }

    pub fn library_buy_facility(
        &self,
        facility: Facility,
        now: u64,
    ) -> Result<LibraryState, EngineError> {
        self.act(now, |game, people| {
            game.buy_facility(facility, people);
        })
    }

    pub fn library_shelve(&self, volume: Volume, now: u64) -> Result<LibraryState, EngineError> {
        self.act(now, |game, _| {
            game.shelve(volume);
        })
    }

    /// helper_id は公開鍵の16進。いない人なら何もしない
    pub fn library_give(
        &self,
        volume: Volume,
        helper_id: &str,
        now: u64,
    ) -> Result<LibraryState, EngineError> {
        self.act(now, |game, people| {
            if let Some(helper) = people.iter().find(|p| hex(&p.public_key) == helper_id) {
                game.give(volume, helper, now);
            }
        })
    }

    pub fn library_next(&self, now: u64) -> Result<LibraryState, EngineError> {
        self.act(now, |game, _| {
            game.next_library();
        })
    }

    /// 画面を開いたことを記録して操作し、あとの状態を返す
    fn act(
        &self,
        now: u64,
        operate: impl FnOnce(&mut Game, &[HistoryEntry]),
    ) -> Result<LibraryState, EngineError> {
        self.with_library(now, |game, people| {
            game.mark_opened(now);
            operate(game, people);
            view::state(game, people, now)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::generate_secret_key;

    const T0: u64 = 1_000_000;

    /// 別の Engine のカードを受信させて、履歴に人を足す
    fn meet(engine: &Engine, name: &str, at: u64) {
        let sender = Engine::new(generate_secret_key(), None).unwrap();
        sender
            .set_profile(name.into(), String::new(), vec![])
            .unwrap();
        for chunk in sender.outgoing_chunks(100).unwrap() {
            engine.receive_chunk(name.into(), chunk, at).unwrap();
        }
    }

    #[test]
    fn met_in_the_game_is_told_once() {
        let engine = Engine::new(generate_secret_key(), None).unwrap();
        engine.library_open(T0).unwrap();
        meet(&engine, "さくら", T0 + 10);
        assert!(engine.library_state(T0 + 20).unwrap().met.is_some());
        assert!(engine.library_state(T0 + 21).unwrap().met.is_none());
    }

    #[test]
    fn met_told_in_the_away_report_is_not_told_again() {
        let engine = Engine::new(generate_secret_key(), None).unwrap();
        meet(&engine, "はると", T0);
        engine.library_open(T0).unwrap();
        meet(&engine, "さくら", T0 + 100);
        // 留守の間に進むよう、ゲームを開いたあと3600秒たってから開き直す
        let opened = engine.library_open(T0 + 3600).unwrap();
        assert_eq!(opened.away.unwrap().met.len(), 1);
        assert!(engine.library_state(T0 + 3601).unwrap().met.is_none());
    }

    #[test]
    fn away_without_a_report_leaves_the_notice_for_state() {
        let engine = Engine::new(generate_secret_key(), None).unwrap();
        engine.library_open(T0).unwrap();
        meet(&engine, "さくら", T0 + 10);
        assert!(engine.library_open(T0 + 20).unwrap().away.is_none());
        assert!(engine.library_state(T0 + 21).unwrap().met.is_some());
    }

    #[test]
    fn peeking_away_before_starting_gives_none() {
        let engine = Engine::new(generate_secret_key(), None).unwrap();
        assert_eq!(engine.library_away(T0).unwrap(), None);
    }
}
