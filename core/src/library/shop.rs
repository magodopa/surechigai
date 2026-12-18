//! 道具と施設の購入

use super::game::Game;
use super::rules::{self, Facility, Tool};
use crate::store::HistoryEntry;

const TOOLS: [Tool; 5] = [
    Tool::Cart,
    Tool::Truck,
    Tool::Ladder,
    Tool::Light,
    Tool::Sorter,
];
const FACILITIES: [Facility; 7] = [
    Facility::ReadingRoom,
    Facility::Board,
    Facility::Roster,
    Facility::Catalog,
    Facility::Lounge,
    Facility::WelcomeParty,
    Facility::Connoisseur,
];
/// 照明が並ぶ、調べた冊数
const LIGHT_AT_CHECKED: f64 = 200.0;

impl Game {
    /// 条件を満たして、画面に並べる道具
    pub fn visible_tools(&self, people: &[HistoryEntry]) -> Vec<Tool> {
        TOOLS
            .into_iter()
            .filter(|&tool| self.tool_is_shown(tool, people))
            .collect()
    }

    /// 条件を満たして、画面に並べる施設。建てたものも含む
    pub fn visible_facilities(&self, people: &[HistoryEntry]) -> Vec<Facility> {
        FACILITIES
            .into_iter()
            .filter(|&facility| self.facility_is_shown(facility, people))
            .collect()
    }

    /// 並んでいないか、しおりが足りなければ何もせず false を返す
    pub fn buy_tool(&mut self, tool: Tool, people: &[HistoryEntry]) -> bool {
        let price = tool.price(self.upgrades.count(tool));
        if !self.tool_is_shown(tool, people) || self.shiori < price {
            return false;
        }
        self.shiori -= price;
        self.upgrades.add_tool(tool);
        true
    }

    /// 並んでいないか、もう建てたか、しおりが足りなければ何もせず false を返す
    pub fn buy_facility(&mut self, facility: Facility, people: &[HistoryEntry]) -> bool {
        let price = facility.price();
        if self.upgrades.has(facility)
            || !self.facility_is_shown(facility, people)
            || self.shiori < price
        {
            return false;
        }
        self.shiori -= price;
        self.upgrades.build(facility);
        true
    }

    /// 道具の効き目を表す数(いま, もう1つ買ったあと)。
    /// 台車は1タップの冊数、ブックトラックと仕分け機はその道具の毎秒の冊数、
    /// 脚立はいま来ている手伝い全員の毎秒の冊数(誰もいなければ倍率)、照明は留守の1時間の冊数
    pub fn tool_effect(&self, tool: Tool, people: &[HistoryEntry], now: u64) -> (f64, f64) {
        let mut after = self.clone();
        after.upgrades.add_tool(tool);
        (
            self.tool_value(tool, people, now),
            after.tool_value(tool, people, now),
        )
    }

    fn tool_value(&self, tool: Tool, people: &[HistoryEntry], now: u64) -> f64 {
        let speeds = self.speeds(people, now);
        match tool {
            Tool::Cart => self.upgrades.books_per_tap(speeds.total()),
            Tool::Truck => speeds.trucks,
            Tool::Sorter => speeds.sorters,
            Tool::Ladder if speeds.helpers.is_empty() => self.upgrades.ladder_bonus(),
            Tool::Ladder => speeds.helpers_total(),
            Tool::Light => self.away_speeds(people, now).total() * 3600.0,
        }
    }

    fn tool_is_shown(&self, tool: Tool, people: &[HistoryEntry]) -> bool {
        self.upgrades.count(tool) > 0
            || match tool {
                Tool::Cart | Tool::Truck => true,
                Tool::Ladder => !people.is_empty(),
                Tool::Light => self.library >= 2 || self.checked >= LIGHT_AT_CHECKED,
                Tool::Sorter => self.library >= 2,
            }
    }

    fn facility_is_shown(&self, facility: Facility, people: &[HistoryEntry]) -> bool {
        self.upgrades.has(facility)
            || match facility {
                Facility::ReadingRoom | Facility::Board | Facility::WelcomeParty => {
                    !people.is_empty()
                }
                Facility::Roster => people.iter().any(|p| rules::stars(p.count) >= 2),
                Facility::Catalog => {
                    !self.picked.is_empty()
                        || !self.shelf.is_empty()
                        || self.given.values().any(|g| g.matching + g.other > 0)
                }
                Facility::Lounge => {
                    self.library >= 2 || self.checked >= rules::library_size(1) / 2.0
                }
                Facility::Connoisseur => self.library >= 2,
            }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::game::Volume;
    use crate::library::rules::GivenBooks;

    fn person(count: u64, last_seen: u64) -> HistoryEntry {
        HistoryEntry {
            public_key: vec![1; 32],
            name: String::new(),
            message: String::new(),
            first_seen_secs: last_seen,
            last_seen_secs: last_seen,
            count,
        }
    }

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() < 1e-9 * b.abs().max(1.0)
    }

    #[test]
    fn price_rises_and_shiori_falls_with_each_tool() {
        let mut game = Game::new(1, &[], 0);
        game.shiori = 100.0;
        assert!(game.buy_tool(Tool::Cart, &[]));
        assert!(game.buy_tool(Tool::Cart, &[]));
        assert_eq!(game.upgrades.count(Tool::Cart), 2);
        assert_eq!(game.shiori, 100.0 - 15.0 - 19.0);
    }

    #[test]
    fn cannot_buy_without_enough_shiori() {
        let mut game = Game::new(1, &[], 0);
        game.shiori = 14.0;
        assert!(!game.buy_tool(Tool::Cart, &[]));
        assert_eq!((game.shiori, game.upgrades.count(Tool::Cart)), (14.0, 0));
    }

    #[test]
    fn cannot_buy_until_shown() {
        let mut game = Game::new(1, &[], 0);
        game.shiori = 1e7;
        assert!(!game.buy_tool(Tool::Ladder, &[]));
        assert!(!game.buy_tool(Tool::Sorter, &[]));
        assert!(!game.buy_facility(Facility::Board, &[]));
        assert!(!game.buy_facility(Facility::Connoisseur, &[]));
        assert_eq!(game.shiori, 1e7);
        let met = [person(1, 0)];
        assert!(game.buy_tool(Tool::Ladder, &met));
        assert!(game.buy_facility(Facility::Board, &met));
    }

    #[test]
    fn facility_is_bought_only_once() {
        let met = [person(1, 0)];
        let mut game = Game::new(1, &met, 0);
        game.shiori = 1e5;
        assert!(game.buy_facility(Facility::ReadingRoom, &met));
        assert!(!game.buy_facility(Facility::ReadingRoom, &met));
        assert_eq!(game.shiori, 1e5 - 20_000.0);
    }

    #[test]
    fn shown_items_follow_their_conditions() {
        let mut game = Game::new(1, &[], 0);
        assert_eq!(game.visible_tools(&[]), [Tool::Cart, Tool::Truck]);
        assert!(game.visible_facilities(&[]).is_empty());

        let met = [person(3, 0)];
        assert_eq!(
            game.visible_tools(&met),
            [Tool::Cart, Tool::Truck, Tool::Ladder]
        );
        assert_eq!(
            game.visible_facilities(&met),
            [
                Facility::ReadingRoom,
                Facility::Board,
                Facility::Roster,
                Facility::WelcomeParty
            ]
        );

        game.checked = 200.0;
        assert!(game.visible_tools(&[]).contains(&Tool::Light));
        game.checked = rules::library_size(1) / 2.0;
        assert!(game.visible_facilities(&[]).contains(&Facility::Lounge));

        game.picked.push(Volume {
            series: 0,
            volume: 1,
        });
        assert!(game.visible_facilities(&[]).contains(&Facility::Catalog));
        game.picked.clear();
        game.given.insert(
            vec![1],
            GivenBooks {
                matching: 0,
                other: 1,
            },
        );
        assert!(game.visible_facilities(&[]).contains(&Facility::Catalog));

        game.library = 2;
        assert_eq!(game.visible_tools(&[]).len(), 4);
        assert!(game.visible_tools(&[]).contains(&Tool::Sorter));
        assert!(
            game.visible_facilities(&[])
                .contains(&Facility::Connoisseur)
        );
    }

    #[test]
    fn owned_tools_stay_shown() {
        let mut game = Game::new(1, &[], 0);
        game.upgrades.add_tool(Tool::Sorter);
        assert!(game.visible_tools(&[]).contains(&Tool::Sorter));
    }

    #[test]
    fn tool_effect_shows_now_and_after() {
        let mut game = Game::new(1, &[], 0);
        assert_eq!(game.tool_effect(Tool::Cart, &[], 0), (1.0, 3.0));
        assert_eq!(game.tool_effect(Tool::Truck, &[], 0), (0.0, 0.15));
        // 誰も来ていない脚立は倍率
        assert_eq!(game.tool_effect(Tool::Ladder, &[], 0), (1.0, 1.07));

        // 1人来ている: 全体の倍率は 1 + 0.1 × 1
        let helper = [person(1, 0)];
        game.upgrades.add_tool(Tool::Ladder);
        let (now, after) = game.tool_effect(Tool::Ladder, &helper, 10);
        assert!(close(now, 1.1 * 1.07) && close(after, 1.1 * 1.14));
        let (now, after) = game.tool_effect(Tool::Light, &helper, 10);
        assert!(close(now, 1.1 * 1.07 * 3600.0) && close(after, 1.1 * 1.07 * 1.07 * 3600.0));
    }
}
