//! ゲームの状態と、時間がたったぶんの進み

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

use super::rules::{self, Facility, Genre, GivenBooks, MAX_AMOUNT, Upgrades};
use crate::store::{HistoryEntry, REENCOUNTER_SECS};

/// 最後に画面を開いていた時刻からこの秒数までは、まだ画面を開いているものとして進める
pub const LIVE_SECS: u64 = 60;
/// 歓迎会で速くなる時間。初めて会った時刻から数える
const PARTY_SECS: u64 = 24 * 60 * 60;
const PARTY_MULTIPLIER: f64 = 2.0;
/// 留守の間、自動で調べる道具(ブックトラック・仕分け機)が出せる速さの割合
const AWAY_MACHINE_RATE: f64 = 0.05;

/// シリーズの数。1つのジャンルに3つずつ、Genre の並び順で入っている
pub const SERIES_COUNT: u8 = 12;
pub const VOLUMES_PER_SERIES: u8 = 5;

/// 掘り出し物の1冊。series は 0 から、volume は 1 から数える
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Volume {
    pub series: u8,
    pub volume: u8,
}

impl Volume {
    pub fn genre(self) -> Genre {
        match self.series / 3 {
            0 => Genre::Literature,
            1 => Genre::Science,
            2 => Genre::Art,
            _ => Genre::Law,
        }
    }
}

/// 最後に画面を開いてから、誰がどれだけ調べたか
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct SinceOpened {
    /// 開いたときの、調べた冊数
    pub checked_before: f64,
    pub helpers: BTreeMap<Vec<u8>, f64>,
    pub trucks: f64,
    pub sorters: f64,
}

/// 保存するゲームの状態。手伝いの人は履歴から決まるので、ここには持たない
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Game {
    /// 何こめの書庫か。1 から数える
    pub library: u32,
    /// 目的の本の位置。checked がここに届くと見つかる
    pub target: f64,
    /// この書庫で調べた冊数。見つけたあと次の書庫に移るまでは、target を超えて増える
    pub checked: f64,
    pub shiori: f64,
    pub upgrades: Upgrades,
    /// 拾って、まだ本棚に入れても渡してもいない本。拾った順
    pub picked: Vec<Volume>,
    pub shelf: BTreeSet<Volume>,
    /// 手伝いの人(公開鍵)に渡した本の数
    pub given: BTreeMap<Vec<u8>, GivenBooks>,
    /// 画面で知らせ済みの、会った回数
    pub told_counts: BTreeMap<Vec<u8>, u64>,
    pub since_opened: SinceOpened,
    /// この時刻まで進めた
    pub advanced_at: u64,
    /// 最後に画面を開いていた時刻
    pub opened_at: u64,
    random_state: u64,
}

/// ある時刻の、毎秒の冊数
pub struct Speeds {
    /// いま来ている人の公開鍵と速さ
    pub helpers: Vec<(Vec<u8>, f64)>,
    pub trucks: f64,
    pub sorters: f64,
}

impl Speeds {
    pub fn helpers_total(&self) -> f64 {
        self.helpers.iter().map(|(_, speed)| speed).sum()
    }

    pub fn total(&self) -> f64 {
        (self.helpers_total() + self.trucks + self.sorters).min(MAX_AMOUNT)
    }
}

/// 最後に会ってから6時間たつまでは、手伝いに来ている
pub fn is_helping(person: &HistoryEntry, at: u64) -> bool {
    at < leaves_at(person)
}

pub fn leaves_at(person: &HistoryEntry) -> u64 {
    person.last_seen_secs.saturating_add(REENCOUNTER_SECS)
}

fn party_ends_at(person: &HistoryEntry) -> u64 {
    person.first_seen_secs.saturating_add(PARTY_SECS)
}

impl Game {
    /// people はすれちがい履歴。始める前に会った人は、知らせ済みとして扱う
    pub fn new(seed: u64, people: &[HistoryEntry], now: u64) -> Self {
        let mut game = Self {
            library: 1,
            target: 0.0,
            checked: 0.0,
            shiori: 0.0,
            upgrades: Upgrades::default(),
            picked: vec![],
            shelf: BTreeSet::new(),
            given: BTreeMap::new(),
            told_counts: people
                .iter()
                .map(|p| (p.public_key.clone(), p.count))
                .collect(),
            since_opened: SinceOpened::default(),
            advanced_at: now,
            opened_at: now,
            random_state: seed,
        };
        game.enter_library(1);
        game
    }

    /// 目的の本の位置は、書庫の後半から選ぶ
    fn enter_library(&mut self, library: u32) {
        self.library = library;
        self.checked = 0.0;
        self.target = (rules::library_size(library) * (0.5 + 0.5 * self.random())).ceil();
    }

    /// 目的の本を見つけていれば、本棚に飾って次の書庫に移る。見つけていなければ何もせず false を返す。
    /// 見つけたあとに調べた分は次の書庫に持ち越す。留守の間に見つけても、残りの時間がむだにならないようにするため
    pub fn next_library(&mut self) -> bool {
        if !self.found() {
            return false;
        }
        let extra = self.checked - self.target;
        self.enter_library(self.library.saturating_add(1));
        self.checked = extra;
        true
    }

    pub fn found(&self) -> bool {
        self.checked >= self.target
    }

    /// 本棚に飾った、目的の本の数
    pub fn found_books(&self) -> u32 {
        self.library - 1
    }

    pub fn finished_series(&self) -> u32 {
        (0..SERIES_COUNT)
            .filter(|&series| self.volumes_on_shelf(series) == VOLUMES_PER_SERIES)
            .count() as u32
    }

    pub fn volumes_on_shelf(&self, series: u8) -> u8 {
        self.shelf.iter().filter(|v| v.series == series).count() as u8
    }

    /// 0 以上 1 未満の乱数(splitmix64)。次の値が決まるように、状態ごと保存する
    pub fn random(&mut self) -> f64 {
        self.random_state = self.random_state.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.random_state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^= z >> 31;
        (z >> 11) as f64 / (1u64 << 53) as f64
    }

    pub fn add_books(&mut self, books: f64) {
        self.checked = (self.checked + books).min(MAX_AMOUNT);
        self.shiori = (self.shiori + books).min(MAX_AMOUNT);
    }

    /// 全員にかかる倍率
    pub fn overall(&self, people: &[HistoryEntry], at: u64) -> f64 {
        let party = self.upgrades.has(Facility::WelcomeParty)
            && people.iter().any(|p| at < party_ends_at(p));
        let overall = self.upgrades.overall(
            people.len() as u64,
            self.finished_series(),
            self.found_books(),
        );
        if party {
            (overall * PARTY_MULTIPLIER).min(MAX_AMOUNT)
        } else {
            overall
        }
    }

    /// person が手伝いに来ているときの、毎秒の冊数
    pub fn helper_speed(&self, person: &HistoryEntry, people: &[HistoryEntry], at: u64) -> f64 {
        self.helper_speed_with(person, self.overall(people, at))
    }

    fn helper_speed_with(&self, person: &HistoryEntry, overall: f64) -> f64 {
        let given = self
            .given
            .get(&person.public_key)
            .copied()
            .unwrap_or_default();
        self.upgrades.helper_speed(person.count, given, overall)
    }

    /// 画面を開いている間の、毎秒の冊数
    pub fn speeds(&self, people: &[HistoryEntry], at: u64) -> Speeds {
        let overall = self.overall(people, at);
        Speeds {
            helpers: people
                .iter()
                .filter(|p| is_helping(p, at))
                .map(|p| (p.public_key.clone(), self.helper_speed_with(p, overall)))
                .collect(),
            trucks: self.upgrades.truck_speed(overall),
            sorters: self.upgrades.sorter_speed(overall),
        }
    }

    /// 留守の間の、毎秒の冊数
    pub fn away_speeds(&self, people: &[HistoryEntry], at: u64) -> Speeds {
        let bonus = self.upgrades.away_bonus();
        let mut speeds = self.speeds(people, at);
        for (_, speed) in &mut speeds.helpers {
            *speed = (*speed * bonus).min(MAX_AMOUNT);
        }
        speeds.trucks = (speeds.trucks * AWAY_MACHINE_RATE * bonus).min(MAX_AMOUNT);
        speeds.sorters = (speeds.sorters * AWAY_MACHINE_RATE * bonus).min(MAX_AMOUNT);
        speeds
    }

    /// now まで進める。履歴を書き換える前に呼ぶこと(最後に会った時刻が変わると、それまでの手伝いを計算できない)。
    /// 画面を閉じたあとに進むのは、休憩室などで決まる上限の時間まで
    pub fn advance(&mut self, people: &[HistoryEntry], now: u64) {
        // 時計が戻ったら進めず、今の時刻から数え直す
        self.opened_at = self.opened_at.min(now);
        let live_until = self.opened_at.saturating_add(LIVE_SECS);
        let end = now.min(
            self.opened_at
                .saturating_add(self.upgrades.away_limit_secs()),
        );
        let mut from = self.advanced_at;
        // 速さが変わる時刻で区切り、区切りの中は同じ速さで進める
        let mut cuts: Vec<u64> = people
            .iter()
            .flat_map(|p| [leaves_at(p), party_ends_at(p)])
            .chain([live_until, end])
            .filter(|&t| from < t && t <= end)
            .collect();
        cuts.sort_unstable();
        cuts.dedup();
        for to in cuts {
            let speeds = if from < live_until {
                self.speeds(people, from)
            } else {
                self.away_speeds(people, from)
            };
            self.work(speeds, (to - from) as f64);
            from = to;
        }
        self.advanced_at = now;
    }

    fn work(&mut self, speeds: Speeds, secs: f64) {
        self.add_books((speeds.total() * secs).min(MAX_AMOUNT));
        let add = |sum: &mut f64, speed: f64| *sum = (*sum + speed * secs).min(MAX_AMOUNT);
        add(&mut self.since_opened.trucks, speeds.trucks);
        add(&mut self.since_opened.sorters, speeds.sorters);
        for (key, speed) in speeds.helpers {
            add(self.since_opened.helpers.entry(key).or_default(), speed);
        }
    }

    /// 画面を開いた(開いている)ことを記録し、それまでの内訳を返して数え直す
    pub fn mark_opened(&mut self, now: u64) -> SinceOpened {
        self.opened_at = now;
        let fresh = SinceOpened {
            checked_before: self.checked,
            ..Default::default()
        };
        std::mem::replace(&mut self.since_opened, fresh)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::rules::Tool;

    const HOUR: u64 = 60 * 60;
    /// ブックトラック10台: 画面を開いている間は毎秒 2.25 冊、留守の間はその 5%
    const LIVE_RATE: f64 = 2.25;
    const AWAY_RATE: f64 = LIVE_RATE * AWAY_MACHINE_RATE;

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() < 1e-6 * b.abs().max(1.0)
    }

    fn truck_game() -> Game {
        let mut game = Game::new(1, &[], 0);
        for _ in 0..10 {
            game.upgrades.add_tool(Tool::Truck);
        }
        game
    }

    fn person(first_seen_secs: u64, last_seen_secs: u64) -> HistoryEntry {
        HistoryEntry {
            public_key: vec![1; 32],
            name: "あ".into(),
            message: String::new(),
            first_seen_secs,
            last_seen_secs,
            count: 1,
        }
    }

    /// 画面を LIVE_SECS だけ開いたあと、away_secs 留守にしたときの冊数
    fn truck_books(away_secs: u64) -> f64 {
        LIVE_RATE * LIVE_SECS as f64 + AWAY_RATE * away_secs as f64
    }

    #[test]
    fn away_progress_stops_at_the_limit() {
        for (lounge, hours) in [(false, 12), (true, 24)] {
            let mut game = truck_game();
            if lounge {
                game.upgrades.build(Facility::Lounge);
            }
            // 途中で進めても、上限は延びない
            game.advance(&[], 6 * HOUR);
            game.advance(&[], 100 * HOUR);
            assert!(close(game.checked, truck_books(hours * HOUR - LIVE_SECS)));
        }
    }

    #[test]
    fn clock_going_back_restarts_from_now() {
        let mut game = truck_game();
        game.advance(&[], 1000);
        game.mark_opened(1000);
        game.advance(&[], 2000);
        let before = game.checked;
        game.advance(&[], 500);
        assert_eq!((game.checked, game.opened_at), (before, 500));
        game.advance(&[], 500 + LIVE_SECS);
        assert!(close(game.checked, before + LIVE_RATE * LIVE_SECS as f64));
    }

    #[test]
    fn helper_works_for_six_hours_after_last_meeting() {
        let mut game = Game::new(1, &[], 0);
        let helper = person(0, 0);
        game.advance(std::slice::from_ref(&helper), 12 * HOUR);
        // 手伝い1人 × 全体の倍率 1.1
        assert!(close(game.checked, 1.1 * REENCOUNTER_SECS as f64));
        assert!(close(
            game.since_opened.helpers[&helper.public_key],
            game.checked
        ));
    }

    #[test]
    fn welcome_party_doubles_for_a_day_from_first_meeting() {
        let mut game = Game::new(1, &[], 0);
        game.upgrades.build(Facility::WelcomeParty);
        // 歓迎会が終わる1時間前から、画面を2時間開いている
        game.opened_at = 23 * HOUR;
        game.advanced_at = 23 * HOUR;
        game.advance(&[person(0, 1000 * HOUR)], 25 * HOUR);
        assert!(close(game.checked, 2.2 * HOUR as f64 + 1.1 * HOUR as f64));
    }

    #[test]
    fn first_minute_is_live_then_away_speed() {
        let mut game = truck_game();
        game.advance(&[], LIVE_SECS + 100);
        assert!(close(game.checked, truck_books(100)));
    }

    #[test]
    fn small_steps_match_one_big_step() {
        let people = [person(0, 3 * HOUR)];
        let (mut small, mut big) = (truck_game(), truck_game());
        for t in (0..=10 * HOUR).step_by(997) {
            small.advance(&people, t);
        }
        small.advance(&people, 10 * HOUR);
        big.advance(&people, 10 * HOUR);
        assert!(close(small.checked, big.checked));
        assert!(close(small.shiori, big.shiori));
    }

    #[test]
    fn next_library_resets_only_checked() {
        let mut game = Game::new(1, &[], 0);
        game.add_books(game.target);
        assert!(game.found());
        let shiori = game.shiori;
        assert!(game.next_library());
        assert_eq!((game.library, game.checked, game.shiori), (2, 0.0, shiori));
        assert!(!game.next_library());
    }

    #[test]
    fn books_checked_after_finding_carry_over() {
        let mut game = Game::new(1, &[], 0);
        game.add_books(game.target + 5.0);
        assert!(game.next_library());
        assert_eq!(game.checked, 5.0);
    }

    #[test]
    fn target_is_in_the_back_half_of_the_library() {
        for seed in 0..200 {
            let game = Game::new(seed, &[], 0);
            let size = rules::library_size(1);
            assert!(
                game.target >= size * 0.5 && game.target <= size,
                "{}",
                game.target
            );
        }
    }
}
