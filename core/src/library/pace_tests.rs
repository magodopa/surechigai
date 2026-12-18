//! 進み方の目安を、本物の Game を動かして確かめる。
//! 1日1回開いて5分遊び、毎日 n 人に会う。会うのは前回閉じた1時間後で、遊ぶ前に帰っている。

use super::game::Game;
use super::rules;
use crate::store::HistoryEntry;

const DAY: u64 = 24 * 3600;
const PLAY_SECS: u64 = 300;
/// 重くならないよう、10秒ごとにまとめて進める
const STEP: u64 = 10;
const TAPS_PER_SEC: f64 = 2.0;
const MAX_DAYS: u64 = 400;

/// d 日目(0 から)に遊ぶ時点での、n 人の履歴。同じ n 人に毎日会う
fn people_on(n: u64, d: u64) -> Vec<HistoryEntry> {
    (0..n)
        .map(|i| HistoryEntry {
            public_key: vec![i as u8; 32],
            name: String::new(),
            message: String::new(),
            first_seen_secs: 3600,
            last_seen_secs: d * DAY + 3600,
            count: d + 1,
        })
        .collect()
}

/// 留守の間と遊んでいる間に、どれだけ進むか(買う道具を選ぶ目安)
fn daily_gain(game: &Game, people: &[HistoryEntry], play_at: u64) -> f64 {
    let met_at = people.first().map_or(0, |p| p.last_seen_secs);
    let away = game.away_speeds(people, met_at + 1);
    let live = game.speeds(people, play_at);
    let tap = game.upgrades.books_per_tap(live.total());
    away.helpers_total() * 6.0 * 3600.0
        + (away.trucks + away.sorters) * game.upgrades.away_limit_secs() as f64
        + PLAY_SECS as f64 * (live.total() + TAPS_PER_SEC * tap)
}

/// 施設は払えるようになったら先に買い、道具は値段あたりの伸びが一番大きいものから買う
fn shop(game: &mut Game, people: &[HistoryEntry], play_at: u64) {
    for facility in game.visible_facilities(people) {
        game.buy_facility(facility, people);
    }
    loop {
        let now = daily_gain(game, people, play_at);
        let best = game
            .visible_tools(people)
            .into_iter()
            .map(|tool| (tool, tool.price(game.upgrades.count(tool))))
            .filter(|&(_, price)| price <= game.shiori)
            .map(|(tool, price)| {
                let mut after = game.clone();
                after.upgrades.add_tool(tool);
                (tool, (daily_gain(&after, people, play_at) - now) / price)
            })
            .filter(|&(_, value)| value > 0.0)
            .max_by(|a, b| a.1.total_cmp(&b.1));
        let Some((tool, _)) = best else { return };
        assert!(game.buy_tool(tool, people));
    }
}

/// 目的の本は 75% の位置に置く
fn set_target(game: &mut Game) {
    game.target = rules::library_size(game.library) * 0.75;
}

/// 毎日 n 人に会う人が、libs 個の書庫をそれぞれ何日目に見つけるか。最初に開いた日を 0 日目とする
fn days_found(n: u64, libs: usize) -> Vec<u64> {
    let mut game = Game::new(1, &[], 0);
    set_target(&mut game);
    let mut found = vec![];
    for d in 0..MAX_DAYS {
        let people = people_on(n, d);
        let open_at = (d + 1) * DAY;
        game.advance(&people, open_at);
        for t in (open_at..open_at + PLAY_SECS).step_by(STEP as usize) {
            game.mark_opened(t);
            let tap = game.upgrades.books_per_tap(game.speeds(&people, t).total());
            game.add_books(tap * TAPS_PER_SEC * STEP as f64);
            game.advance(&people, t + STEP);
            shop(&mut game, &people, open_at);
            while game.found() {
                found.push(d);
                game.next_library();
                set_target(&mut game);
            }
        }
        assert!(game.shiori.is_finite() && game.checked.is_finite());
        if found.len() >= libs {
            return found;
        }
    }
    panic!(
        "{MAX_DAYS}日で {} こめまでしか見つからなかった",
        found.len()
    );
}

/// 2〜10こめの書庫にかかる日数の平均
fn mean_days_of_2nd_to_10th(n: u64) -> f64 {
    let found = days_found(n, 10);
    (found[9] - found[0]) as f64 / 9.0
}

#[test]
fn first_library_takes_a_few_days() {
    let first = |n| days_found(n, 1)[0];
    assert!((2..=4).contains(&first(3)), "3人: {}日", first(3));
    assert!((2..=4).contains(&first(1)), "1人: {}日", first(1));
    assert!((5..=10).contains(&first(0)), "0人: {}日", first(0));
}

#[test]
fn later_libraries_take_about_a_day() {
    let three = mean_days_of_2nd_to_10th(3);
    assert!((0.4..=1.0).contains(&three), "3人: {three}日");
    let one = mean_days_of_2nd_to_10th(1);
    assert!((0.5..=1.5).contains(&one), "1人: {one}日");
    let alone = mean_days_of_2nd_to_10th(0);
    assert!((1.0..=3.0).contains(&alone), "0人: {alone}日");
}

#[test]
fn meeting_three_people_a_day_passes_the_100th_library() {
    let found = days_found(3, 100);
    assert!(found[99] <= 100, "{}日", found[99]);
}
