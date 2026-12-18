//! ゲームの計算の決まり。状態は持たず、渡された数から答えを返すだけ

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

/// 冊数・しおり・値段・速さの上限。無限大や NaN を保存や画面に渡さないために頭打ちにする
pub const MAX_AMOUNT: f64 = 1e300;

fn cap(x: f64) -> f64 {
    x.min(MAX_AMOUNT)
}

/// 手伝いの人の専門
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Genre {
    Literature,
    Science,
    Art,
    Law,
}

/// 公開鍵の先頭バイトは偏らないので、そのまま4つに分ける
pub fn genre_of(public_key: &[u8]) -> Genre {
    match public_key.first().copied().unwrap_or(0) % 4 {
        0 => Genre::Literature,
        1 => Genre::Science,
        2 => Genre::Art,
        _ => Genre::Law,
    }
}

/// ★が上がる会った回数(★2, ★3, ★4, ★5)
const STAR_AT: [u64; 4] = [3, 6, 10, 15];

pub fn stars(count: u64) -> u32 {
    1 + STAR_AT.iter().filter(|&&at| count >= at).count() as u32
}

/// 次の★まであと何回か。★5 なら None
pub fn meets_to_next_star(count: u64) -> Option<u64> {
    STAR_AT.iter().find(|&&at| count < at).map(|at| at - count)
}

/// 書庫の本の数。library は 1 から数える
pub fn library_size(library: u32) -> f64 {
    cap(1e6 * 3f64.powf(library.saturating_sub(1) as f64))
}

/// しおりで何度でも買える道具
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Tool {
    /// 台車
    Cart,
    /// ブックトラック
    Truck,
    /// 脚立
    Ladder,
    /// 照明
    Light,
    /// 仕分け機
    Sorter,
}

impl Tool {
    /// 最初の値段
    fn base_price(self) -> f64 {
        match self {
            Tool::Cart => 15.0,
            Tool::Truck => 50.0,
            Tool::Ladder => 300.0,
            Tool::Light => 400.0,
            Tool::Sorter => 30_000.0,
        }
    }

    /// 50個のあとも10個増えるごとに効果が2倍になる道具
    fn keeps_doubling(self) -> bool {
        matches!(self, Tool::Ladder | Tool::Truck | Tool::Sorter)
    }

    /// owned 個持っているときの、次の1個の値段
    pub fn price(self, owned: u32) -> f64 {
        cap((self.base_price() * 1.25f64.powf(owned as f64)).ceil())
    }

    /// 個数 × 倍率。10・25・50 個で ×1.5 になる
    pub fn power(self, owned: u32) -> f64 {
        let mut multiplier =
            1.5f64.powi([10, 25, 50].iter().filter(|&&at| owned >= at).count() as i32);
        if self.keeps_doubling() && owned >= 60 {
            multiplier *= 2f64.powf(((owned - 50) / 10) as f64);
        }
        cap(owned as f64 * multiplier)
    }
}

/// しおりで1回だけ買える施設
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Facility {
    /// 閲覧室
    ReadingRoom,
    /// 掲示板
    Board,
    /// 名簿
    Roster,
    /// 目録室
    Catalog,
    /// 休憩室
    Lounge,
    /// 歓迎会
    WelcomeParty,
    /// 目利き
    Connoisseur,
}

impl Facility {
    pub fn price(self) -> f64 {
        match self {
            Facility::ReadingRoom => 20_000.0,
            Facility::Board => 50_000.0,
            Facility::Roster => 80_000.0,
            Facility::Catalog => 100_000.0,
            Facility::Lounge => 150_000.0,
            Facility::WelcomeParty => 200_000.0,
            Facility::Connoisseur => 500_000.0,
        }
    }
}

/// 手伝いの人に渡した本の数。matching は専門と同じジャンル、other はそれ以外
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct GivenBooks {
    pub matching: u32,
    pub other: u32,
}

/// 買った道具と施設
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Upgrades {
    tools: BTreeMap<Tool, u32>,
    facilities: BTreeSet<Facility>,
}

impl Upgrades {
    pub fn count(&self, tool: Tool) -> u32 {
        self.tools.get(&tool).copied().unwrap_or(0)
    }

    pub fn has(&self, facility: Facility) -> bool {
        self.facilities.contains(&facility)
    }

    /// しおりを払ったかは確かめない
    pub fn add_tool(&mut self, tool: Tool) {
        let count = self.tools.entry(tool).or_default();
        *count = count.saturating_add(1);
    }

    /// しおりを払ったかは確かめない
    pub fn build(&mut self, facility: Facility) {
        self.facilities.insert(facility);
    }

    fn power(&self, tool: Tool) -> f64 {
        tool.power(self.count(tool))
    }

    /// 全員にかかる倍率。met は会った人数、finished_series はそろったシリーズ数
    pub fn overall(&self, met: u64, finished_series: u32, found_books: u32) -> f64 {
        let per_person = if self.has(Facility::Board) { 0.2 } else { 0.1 };
        cap((1.0 + per_person * met as f64)
            * (1.0 + 0.2 * finished_series as f64)
            * 2f64.powf(found_books as f64))
    }

    /// 手伝いの人1人の毎秒の冊数。count_met はその人に会った回数
    pub fn helper_speed(&self, count_met: u64, given: GivenBooks, overall: f64) -> f64 {
        let per_star = if self.has(Facility::Roster) { 0.7 } else { 0.5 };
        let (per_matching, per_other) = if self.has(Facility::ReadingRoom) {
            (0.2, 0.06)
        } else {
            (0.1, 0.03)
        };
        cap((1.0 + per_star * (stars(count_met) - 1) as f64)
            * (1.0 + per_matching * given.matching as f64 + per_other * given.other as f64)
            * self.ladder_bonus()
            * overall)
    }

    /// 手伝いの人の速さにかかる、脚立の倍率
    pub fn ladder_bonus(&self) -> f64 {
        1.0 + 0.07 * self.power(Tool::Ladder)
    }

    /// ブックトラックの毎秒の冊数
    pub fn truck_speed(&self, overall: f64) -> f64 {
        cap(0.15 * self.power(Tool::Truck) * overall)
    }

    /// 仕分け機の毎秒の冊数
    pub fn sorter_speed(&self, overall: f64) -> f64 {
        cap(1.5 * self.power(Tool::Sorter) * overall)
    }

    /// タップ1回で調べる冊数。speed_per_sec は全体の毎秒の冊数
    pub fn books_per_tap(&self, speed_per_sec: f64) -> f64 {
        let min = 1.0 + 2.0 * self.count(Tool::Cart) as f64;
        cap(min.max(speed_per_sec * (0.2 + 0.03 * self.power(Tool::Cart))))
    }

    /// 留守の間に進む量にかかる倍率
    pub fn away_bonus(&self) -> f64 {
        1.0 + 0.07 * self.power(Tool::Light)
    }

    /// 留守の間に進める最大の秒数
    pub fn away_limit_secs(&self) -> u64 {
        let hours = if self.has(Facility::Lounge) { 24 } else { 12 };
        hours * 60 * 60
    }

    /// タップで掘り出し物が出る確率
    pub fn find_chance(&self) -> f64 {
        if self.has(Facility::Connoisseur) {
            0.024
        } else {
            0.02
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() < 1e-9 * b.abs().max(1.0)
    }

    fn upgrades(tools: &[(Tool, u32)], facilities: &[Facility]) -> Upgrades {
        Upgrades {
            tools: tools.iter().copied().collect(),
            facilities: facilities.iter().copied().collect(),
        }
    }

    #[test]
    fn genre_is_fixed_by_key_and_covers_all_four() {
        let genres: Vec<Genre> = (0..4u8)
            .map(|b| {
                let mut key = [7u8; 32];
                key[0] = b;
                assert_eq!(genre_of(&key), genre_of(&key));
                genre_of(&key)
            })
            .collect();
        for g in [Genre::Literature, Genre::Science, Genre::Art, Genre::Law] {
            assert!(genres.contains(&g));
        }
    }

    #[test]
    fn stars_rise_at_3_6_10_15_and_stop_at_5() {
        let s: Vec<u32> = [1, 2, 3, 5, 6, 9, 10, 14, 15, 100].map(stars).to_vec();
        assert_eq!(s, [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
        assert_eq!(meets_to_next_star(3), Some(3));
        assert_eq!(meets_to_next_star(15), None);
    }

    #[test]
    fn price_rises_with_each_purchase() {
        assert_eq!(Tool::Cart.price(0), 15.0);
        assert_eq!(Tool::Cart.price(1), 19.0); // 18.75 を切り上げ
        assert!(Tool::Sorter.price(3) > Tool::Sorter.price(2));
    }

    #[test]
    fn tool_power_steps_at_10_25_50_and_doubles_only_for_some() {
        assert!(close(Tool::Cart.power(9), 9.0));
        assert!(close(Tool::Cart.power(10), 15.0));
        assert!(close(Tool::Cart.power(25), 25.0 * 2.25));
        assert!(close(Tool::Cart.power(50), 50.0 * 3.375));
        for tool in [Tool::Ladder, Tool::Truck, Tool::Sorter] {
            assert!(close(tool.power(60), 60.0 * 3.375 * 2.0));
            assert!(close(tool.power(70), 70.0 * 3.375 * 4.0));
        }
        for tool in [Tool::Cart, Tool::Light] {
            assert!(close(tool.power(70), 70.0 * 3.375));
        }
    }

    #[test]
    fn helper_speed_follows_the_formula() {
        let given = GivenBooks {
            matching: 5,
            other: 10,
        };
        let plain = upgrades(&[(Tool::Ladder, 10)], &[]);
        // ★3 → 2.0、本 → 1.8、脚立 → 2.05、全体 → 2
        assert!(close(
            plain.helper_speed(6, given, 2.0),
            2.0 * 1.8 * 2.05 * 2.0
        ));
        let full = upgrades(
            &[(Tool::Ladder, 10)],
            &[Facility::Roster, Facility::ReadingRoom],
        );
        assert!(close(
            full.helper_speed(6, given, 2.0),
            2.4 * 2.6 * 2.05 * 2.0
        ));
    }

    #[test]
    fn overall_and_other_speeds() {
        let none = Upgrades::default();
        assert!(close(none.overall(5, 2, 3), 1.5 * 1.4 * 8.0));
        let board = upgrades(&[], &[Facility::Board]);
        assert!(close(board.overall(5, 2, 3), 2.0 * 1.4 * 8.0));
        let u = upgrades(
            &[(Tool::Truck, 10), (Tool::Sorter, 2), (Tool::Cart, 2)],
            &[],
        );
        assert!(close(u.truck_speed(2.0), 0.15 * 15.0 * 2.0));
        assert!(close(u.sorter_speed(2.0), 1.5 * 2.0 * 2.0));
        assert!(close(u.books_per_tap(100.0), 100.0 * (0.2 + 0.06))); // 26 > 1 + 2×2
        assert!(close(u.books_per_tap(1.0), 5.0));
    }

    #[test]
    fn facilities_change_limit_and_chance() {
        let u = upgrades(&[], &[Facility::Lounge, Facility::Connoisseur]);
        assert_eq!(Upgrades::default().away_limit_secs(), 12 * 3600);
        assert_eq!(u.away_limit_secs(), 24 * 3600);
        assert_eq!(Upgrades::default().find_chance(), 0.02);
        assert_eq!(u.find_chance(), 0.024);
    }

    #[test]
    fn huge_values_stay_finite_and_capped() {
        let u = upgrades(
            &[
                (Tool::Cart, 5000),
                (Tool::Truck, 5000),
                (Tool::Ladder, 5000),
                (Tool::Light, 5000),
                (Tool::Sorter, 5000),
            ],
            &[],
        );
        let overall = u.overall(100_000, 1000, 699);
        let helper = u.helper_speed(
            100,
            GivenBooks {
                matching: u32::MAX,
                other: u32::MAX,
            },
            overall,
        );
        let values = [
            library_size(700),
            Tool::Sorter.price(5000),
            overall,
            helper,
            u.truck_speed(overall),
            u.sorter_speed(overall),
            u.books_per_tap(helper),
            u.away_bonus(),
        ];
        for v in values {
            assert!(v.is_finite() && v <= MAX_AMOUNT, "{v}");
        }
    }
}
