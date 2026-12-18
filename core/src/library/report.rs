//! 留守の間の内訳と、すれちがいの知らせ

use serde::Serialize;

use super::game::{Game, SinceOpened, is_helping};
use super::rules::{self, Genre, MAX_AMOUNT};
use super::view::hex;
use crate::store::{HistoryEntry, REENCOUNTER_SECS};

/// 留守の報告を出す、画面を閉じていた最短の秒数
const AWAY_REPORT_SECS: u64 = 60;

/// 新しくすれちがった人か、帰ったあとにまた会った人
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct MetPerson {
    pub id: String,
    pub name: String,
    pub genre: Genre,
    pub first: bool,
    pub stars_before: u32,
    pub stars: u32,
    pub meets_to_next_star: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct MetNotice {
    pub people: Vec<MetPerson>,
    pub per_sec_before: f64,
    pub per_sec: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct AwayHelper {
    pub id: String,
    pub name: String,
    pub books: f64,
    /// もう帰った
    pub left: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct AwayReport {
    pub secs: u64,
    pub limit_secs: u64,
    pub capped: bool,
    pub books: f64,
    pub library: u32,
    pub size: f64,
    pub checked_before: f64,
    pub checked: f64,
    pub helpers: Vec<AwayHelper>,
    pub trucks: f64,
    pub sorters: f64,
    pub met: Vec<MetPerson>,
}

/// opened_at(進める前に最後に画面を開いていた時刻)から now までの報告。
/// 1分未満か、1冊も進んでいなければ None。何も変えない
pub fn away_report(
    game: &Game,
    people: &[HistoryEntry],
    now: u64,
    opened_at: u64,
    since: &SinceOpened,
) -> Option<AwayReport> {
    let secs = now.saturating_sub(opened_at);
    let books =
        (since.helpers.values().sum::<f64>() + since.trucks + since.sorters).min(MAX_AMOUNT);
    if secs < AWAY_REPORT_SECS || books < 1.0 {
        return None;
    }
    let mut helpers: Vec<AwayHelper> = since
        .helpers
        .iter()
        .filter(|&(_, &books)| books >= 1.0)
        .filter_map(|(key, &books)| {
            let person = people.iter().find(|p| &p.public_key == key)?;
            Some(AwayHelper {
                id: hex(key),
                name: person.name.clone(),
                books,
                left: !is_helping(person, now),
            })
        })
        .collect();
    helpers.sort_by(|a, b| b.books.total_cmp(&a.books));
    let limit_secs = game.upgrades.away_limit_secs();
    Some(AwayReport {
        secs,
        limit_secs,
        capped: secs >= limit_secs,
        books,
        library: game.library,
        size: rules::library_size(game.library),
        checked_before: since.checked_before.min(game.target),
        checked: game.checked.min(game.target),
        helpers,
        trucks: since.trucks,
        sorters: since.sorters,
        met: unannounced(game, people, now).map_or_else(Vec::new, |notice| notice.people),
    })
}

/// まだ知らせていないすれちがい。何も変えない。知らせたら mark_told を呼ぶ
pub fn unannounced(game: &Game, people: &[HistoryEntry], now: u64) -> Option<MetNotice> {
    let mut met = vec![];
    // 知らせる人がいなかったとしたときの履歴
    let mut before = vec![];
    for person in people {
        match game.told_counts.get(&person.public_key) {
            None => met.push(met_person(person, None)),
            Some(&told) if person.count > told => {
                met.push(met_person(person, Some(told)));
                // 会った回数を戻し、帰った扱いにする
                before.push(HistoryEntry {
                    count: told,
                    last_seen_secs: now.saturating_sub(REENCOUNTER_SECS),
                    ..person.clone()
                });
            }
            Some(_) => before.push(person.clone()),
        }
    }
    if met.is_empty() {
        return None;
    }
    Some(MetNotice {
        people: met,
        per_sec_before: game.speeds(&before, now).total(),
        per_sec: game.speeds(people, now).total(),
    })
}

/// told は知らせ済みの回数。初めて会った人は None
fn met_person(person: &HistoryEntry, told: Option<u64>) -> MetPerson {
    MetPerson {
        id: hex(&person.public_key),
        name: person.name.clone(),
        genre: rules::genre_of(&person.public_key),
        first: told.is_none(),
        stars_before: told.map_or(1, rules::stars),
        stars: rules::stars(person.count),
        meets_to_next_star: rules::meets_to_next_star(person.count),
    }
}

pub fn mark_told(game: &mut Game, people: &[HistoryEntry]) {
    for person in people {
        game.told_counts
            .insert(person.public_key.clone(), person.count);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const T0: u64 = 1_000_000;

    fn person(id: u8, count: u64) -> HistoryEntry {
        HistoryEntry {
            public_key: vec![id; 32],
            name: format!("人{id}"),
            message: String::new(),
            first_seen_secs: T0,
            last_seen_secs: T0,
            count,
        }
    }

    /// T0 に始めて、secs 秒たった留守の報告
    fn away_after(people: &[HistoryEntry], secs: u64) -> (Game, Option<AwayReport>) {
        let mut game = Game::new(1, &[], T0);
        game.advance(people, T0 + secs);
        let report = away_report(&game, people, T0 + secs, T0, &game.since_opened);
        (game, report)
    }

    #[test]
    fn no_report_under_a_minute() {
        assert_eq!(away_after(&[person(1, 1)], 59).1, None);
    }

    #[test]
    fn breakdown_adds_up_and_most_books_come_first() {
        let people = [person(1, 1), person(2, 6)];
        let (game, report) = away_after(&people, 3600);
        let report = report.unwrap();
        let breakdown: f64 =
            report.helpers.iter().map(|h| h.books).sum::<f64>() + report.trucks + report.sorters;
        assert!((report.books - breakdown).abs() < 1e-6);
        assert!((report.books - game.shiori).abs() < 1e-6);
        assert!((report.checked - report.checked_before - report.books).abs() < 1e-6);
        assert_eq!(report.helpers[0].id, hex(&[2; 32]));
        assert!(!report.capped);
    }

    #[test]
    fn people_who_went_home_are_marked_left() {
        let (_, report) = away_after(&[person(1, 1)], 7 * 3600);
        assert!(report.unwrap().helpers[0].left);
        let (_, report) = away_after(&[person(1, 1)], 13 * 3600);
        assert!(report.unwrap().capped);
    }

    #[test]
    fn notice_tells_first_meeting_and_rising_stars_but_not_unchanged() {
        // 1(★1のまま)、2(2回→3回で★2)は知らせ済み。3 は初めて
        let told = [person(1, 1), person(2, 2)];
        let game = Game::new(1, &told, T0);
        let people = [person(1, 1), person(2, 3), person(3, 1)];
        let notice = unannounced(&game, &people, T0).unwrap();
        let met: Vec<(bool, u32, u32)> = notice
            .people
            .iter()
            .map(|p| (p.first, p.stars_before, p.stars))
            .collect();
        assert_eq!(met, [(false, 1, 2), (true, 1, 1)]);
        assert!(notice.per_sec_before < notice.per_sec);
        assert_eq!(unannounced(&game, &told, T0), None);
    }

    #[test]
    fn same_person_is_not_told_twice() {
        let mut game = Game::new(1, &[], T0);
        let people = [person(1, 1)];
        assert!(unannounced(&game, &people, T0).is_some());
        mark_told(&mut game, &people);
        assert_eq!(unannounced(&game, &people, T0), None);
    }
}
