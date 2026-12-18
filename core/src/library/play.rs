//! タップと、拾った本の使い道

use super::game::{Game, SERIES_COUNT, VOLUMES_PER_SERIES, Volume, is_helping};
use super::rules::{Facility, GivenBooks, genre_of};
use crate::store::HistoryEntry;

/// 画面の不具合で大きな数が来ても固まらないための、1回の呼び出しで受け付ける上限
const MAX_TAPS: u32 = 100;

impl Game {
    /// now の速さで count 回タップし、出た掘り出し物を返す。掘り出し物は picked に加える
    pub fn tap(&mut self, people: &[HistoryEntry], now: u64, count: u32) -> Vec<Volume> {
        let books = self
            .upgrades
            .books_per_tap(self.speeds(people, now).total());
        let mut found = vec![];
        for _ in 0..count.min(MAX_TAPS) {
            // 見つけたあとは「見つけた!」の画面が出ているので、何も起こさない
            if self.found() {
                break;
            }
            self.add_books(books);
            if self.random() < self.upgrades.find_chance() {
                let volume = self.random_volume();
                self.picked.push(volume);
                found.push(volume);
            }
        }
        found
    }

    /// 60冊から1冊。目録室があれば半分の確率で、まだ持っていない巻から選ぶ
    fn random_volume(&mut self) -> Volume {
        let all = (0..SERIES_COUNT).flat_map(|series| {
            (1..=VOLUMES_PER_SERIES).map(move |volume| Volume { series, volume })
        });
        let mut candidates: Vec<Volume> = all.collect();
        if self.upgrades.has(Facility::Catalog) && self.random() < 0.5 {
            let missing: Vec<Volume> = candidates
                .iter()
                .copied()
                .filter(|v| !self.shelf.contains(v) && !self.picked.contains(v))
                .collect();
            if !missing.is_empty() {
                candidates = missing;
            }
        }
        candidates[(self.random() * candidates.len() as f64) as usize]
    }

    /// 拾った本を本棚に入れる。持っていないか、もう本棚にある巻なら何もせず false を返す
    pub fn shelve(&mut self, volume: Volume) -> bool {
        if self.shelf.contains(&volume) {
            return false;
        }
        self.take_picked(volume) && self.shelf.insert(volume)
    }

    /// 拾った本を手伝いの人に渡す。持っていないか、いま来ていない人なら何もせず false を返す
    pub fn give(&mut self, volume: Volume, helper: &HistoryEntry, now: u64) -> bool {
        if !is_helping(helper, now) || !self.take_picked(volume) {
            return false;
        }
        let given = self.given_after(volume, helper);
        self.given.insert(helper.public_key.clone(), given);
        true
    }

    /// volume を渡したとしたときの、helper に渡した本の数
    pub fn given_after(&self, volume: Volume, helper: &HistoryEntry) -> GivenBooks {
        let mut given = self
            .given
            .get(&helper.public_key)
            .copied()
            .unwrap_or_default();
        if genre_of(&helper.public_key) == volume.genre() {
            given.matching = given.matching.saturating_add(1);
        } else {
            given.other = given.other.saturating_add(1);
        }
        given
    }

    /// 同じ巻が複数あれば、先に拾った1冊だけを取り出す
    fn take_picked(&mut self, volume: Volume) -> bool {
        let Some(at) = self.picked.iter().position(|&v| v == volume) else {
            return false;
        };
        self.picked.remove(at);
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::rules::Tool;

    const NOW: u64 = 1_000_000;

    fn person(first_byte: u8, last_seen_secs: u64) -> HistoryEntry {
        let mut key = vec![0u8; 32];
        key[0] = first_byte;
        HistoryEntry {
            public_key: key,
            name: String::new(),
            message: String::new(),
            first_seen_secs: last_seen_secs,
            last_seen_secs,
            count: 1,
        }
    }

    fn vol(series: u8, volume: u8) -> Volume {
        Volume { series, volume }
    }

    #[test]
    fn tap_amount_grows_with_speed() {
        let mut slow = Game::new(1, &[], NOW);
        slow.tap(&[], NOW, 1);
        assert_eq!(slow.checked, 1.0);

        let mut fast = Game::new(1, &[], NOW);
        for _ in 0..100 {
            fast.upgrades.add_tool(Tool::Truck);
        }
        let expected = fast.upgrades.books_per_tap(fast.speeds(&[], NOW).total());
        fast.tap(&[], NOW, 1);
        assert_eq!(fast.checked, expected);
        assert!(expected > 1.0);
    }

    #[test]
    fn tap_finds_about_two_percent_and_collects_them() {
        let mut game = Game::new(7, &[], NOW);
        let mut found = 0;
        for _ in 0..100 {
            found += game.tap(&[], NOW, 100).len();
        }
        assert!((150..250).contains(&found), "{found}");
        assert_eq!(game.picked.len(), found);
    }

    #[test]
    fn tap_count_is_capped_per_call() {
        let mut game = Game::new(1, &[], NOW);
        game.tap(&[], NOW, u32::MAX);
        assert_eq!(game.checked, MAX_TAPS as f64);
    }

    #[test]
    fn same_seed_gives_same_result() {
        let run = || {
            let mut game = Game::new(42, &[], NOW);
            (0..20)
                .flat_map(|_| game.tap(&[], NOW, 50))
                .collect::<Vec<_>>()
        };
        assert_eq!(run(), run());
    }

    #[test]
    fn catalog_favors_volumes_not_owned() {
        let missing = vol(11, 5);
        let hits = |catalog: bool| {
            let mut game = Game::new(3, &[], NOW);
            if catalog {
                game.upgrades.build(Facility::Catalog);
            }
            for series in 0..SERIES_COUNT {
                for volume in 1..=VOLUMES_PER_SERIES {
                    game.shelf.insert(vol(series, volume));
                }
            }
            game.shelf.remove(&missing);
            (0..1000)
                .filter(|_| game.random_volume() == missing)
                .count()
        };
        assert!(hits(false) < 60, "{}", hits(false));
        assert!(hits(true) > 400, "{}", hits(true));
    }

    #[test]
    fn shelve_moves_picked_to_shelf_once() {
        let mut game = Game::new(1, &[], NOW);
        game.picked = vec![vol(0, 1), vol(0, 1)];
        assert!(game.shelve(vol(0, 1)));
        assert_eq!(game.picked, [vol(0, 1)]);
        // もう本棚にある巻は入れられず、picked に残る
        assert!(!game.shelve(vol(0, 1)));
        assert_eq!(game.picked, [vol(0, 1)]);
        // 持っていない本は入れられない
        assert!(!game.shelve(vol(5, 2)));
    }

    #[test]
    fn five_volumes_finish_a_series() {
        let mut game = Game::new(1, &[], NOW);
        game.picked = (1..=5).map(|v| vol(2, v)).collect();
        for v in 1..=5 {
            assert!(game.shelve(vol(2, v)));
        }
        assert_eq!(game.finished_series(), 1);
    }

    #[test]
    fn give_removes_book_and_matching_genre_speeds_more() {
        let helper = person(0, NOW); // 専門は文学
        let people = [helper.clone()];
        let mut game = Game::new(1, &people, NOW);
        game.picked = vec![vol(0, 1), vol(3, 1)];
        let before = game.helper_speed(&helper, &people, NOW);
        assert!(game.give(vol(0, 1), &helper, NOW));
        let after_matching = game.helper_speed(&helper, &people, NOW);
        assert!(game.give(vol(3, 1), &helper, NOW));
        let after_other = game.helper_speed(&helper, &people, NOW);
        assert!(game.picked.is_empty());
        assert!(after_matching - before > after_other - after_matching);
        assert!(after_other > after_matching);
    }

    #[test]
    fn cannot_use_what_is_not_held_or_give_to_absent_helper() {
        let gone = person(0, 0);
        let helper = person(0, NOW);
        let mut game = Game::new(1, &[], NOW);
        game.picked = vec![vol(0, 1)];
        assert!(!game.give(vol(0, 1), &gone, NOW + 7 * 3600));
        assert!(!game.give(vol(1, 1), &helper, NOW));
        assert!(!game.shelve(vol(1, 1)));
        assert_eq!(game.picked, [vol(0, 1)]);
        assert!(game.given.is_empty());
    }

    #[test]
    fn tap_does_nothing_once_found() {
        let mut game = Game::new(1, &[], NOW);
        game.checked = game.target;
        let shiori = game.shiori;
        assert!(game.tap(&[], NOW, 100).is_empty());
        assert_eq!(game.shiori, shiori);
        assert!(game.picked.is_empty());
    }
}
