//! 画面に渡す形。項目名は mobile/src/games/library/types.ts と同じにする

use std::cmp::Reverse;

use serde::Serialize;

use super::game::{Game, VOLUMES_PER_SERIES, Volume, is_helping, leaves_at};
use super::report::{AwayReport, MetNotice};
use super::rules::{self, Facility, Genre, Tool};
use crate::store::HistoryEntry;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ToolView {
    pub id: Tool,
    pub count: u32,
    pub price: f64,
    pub now: f64,
    pub next: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct FacilityView {
    pub id: Facility,
    pub price: f64,
    pub built: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct HelperView {
    pub id: String,
    pub name: String,
    pub genre: Genre,
    pub stars: u32,
    pub meets_to_next_star: Option<u64>,
    pub per_sec: f64,
    pub leaves_in_secs: Option<u64>,
    pub matching_books: u32,
    pub other_books: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct GiveView {
    pub helper_id: String,
    pub per_sec: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct PickedView {
    #[serde(flatten)]
    pub volume: Volume,
    pub on_shelf: bool,
    pub left_after_shelving: u8,
    pub gives: Vec<GiveView>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LibraryState {
    pub library: u32,
    pub size: f64,
    pub checked: f64,
    pub found: bool,
    pub found_books: u32,
    pub shiori: f64,
    pub per_sec: f64,
    pub trucks_per_sec: f64,
    pub sorters_per_sec: f64,
    pub per_tap: f64,
    pub tools: Vec<ToolView>,
    pub facilities: Vec<FacilityView>,
    pub helpers: Vec<HelperView>,
    pub picked: Vec<PickedView>,
    pub shelf: Vec<Volume>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LibraryOpened {
    pub state: LibraryState,
    pub away: Option<AwayReport>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LibraryUpdate {
    pub state: LibraryState,
    pub met: Option<MetNotice>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LibraryTapped {
    pub state: LibraryState,
    pub finds: Vec<Volume>,
}

/// 公開鍵の16進。画面で人を見分ける id
pub fn hex(key: &[u8]) -> String {
    key.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn state(game: &Game, people: &[HistoryEntry], now: u64) -> LibraryState {
    let speeds = game.speeds(people, now);
    let per_sec = speeds.total();
    LibraryState {
        library: game.library,
        size: rules::library_size(game.library),
        // 見つけたあとに調べた分は次の書庫のもの
        checked: game.checked.min(game.target),
        found: game.found(),
        found_books: game.found_books(),
        shiori: game.shiori,
        per_sec,
        trucks_per_sec: speeds.trucks,
        sorters_per_sec: speeds.sorters,
        per_tap: game.upgrades.books_per_tap(per_sec),
        tools: game
            .visible_tools(people)
            .into_iter()
            .map(|id| {
                let count = game.upgrades.count(id);
                let (current, next) = game.tool_effect(id, people, now);
                ToolView {
                    id,
                    count,
                    price: id.price(count),
                    now: current,
                    next,
                }
            })
            .collect(),
        facilities: game
            .visible_facilities(people)
            .into_iter()
            .map(|id| FacilityView {
                id,
                price: id.price(),
                built: game.upgrades.has(id),
            })
            .collect(),
        helpers: helpers(game, people, now),
        picked: picked(game, people, now),
        shelf: game.shelf.iter().copied().collect(),
    }
}

/// いま来ている人が先、その中は最後に会ったのが新しい順
fn helpers(game: &Game, people: &[HistoryEntry], now: u64) -> Vec<HelperView> {
    let mut sorted: Vec<&HistoryEntry> = people.iter().collect();
    sorted.sort_by_key(|p| (!is_helping(p, now), Reverse(p.last_seen_secs)));
    sorted
        .into_iter()
        .map(|p| {
            let given = game.given.get(&p.public_key).copied().unwrap_or_default();
            HelperView {
                id: hex(&p.public_key),
                name: p.name.clone(),
                genre: rules::genre_of(&p.public_key),
                stars: rules::stars(p.count),
                meets_to_next_star: rules::meets_to_next_star(p.count),
                per_sec: game.helper_speed(p, people, now),
                leaves_in_secs: is_helping(p, now).then(|| leaves_at(p) - now),
                matching_books: given.matching,
                other_books: given.other,
            }
        })
        .collect()
}

fn picked(game: &Game, people: &[HistoryEntry], now: u64) -> Vec<PickedView> {
    let overall = game.overall(people, now);
    let gives = |volume| {
        people
            .iter()
            .filter(|p| is_helping(p, now))
            .map(|p| GiveView {
                helper_id: hex(&p.public_key),
                per_sec: game
                    .upgrades
                    .helper_speed(p.count, game.given_after(volume, p), overall),
            })
            .collect()
    };
    game.picked
        .iter()
        .enumerate()
        .map(|(i, &volume)| {
            let on_shelf = game.shelf.contains(&volume);
            let shelved = game.volumes_on_shelf(volume.series) + u8::from(!on_shelf);
            PickedView {
                volume,
                on_shelf,
                left_after_shelving: VOLUMES_PER_SERIES - shelved,
                // 画面は先頭の1冊ずつしか出さない。毎秒、全部の本と人の組み合わせを計算しないようにする
                gives: if i == 0 { gives(volume) } else { vec![] },
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use ciborium::Value;

    use super::*;
    use crate::library::report::{AwayHelper, MetPerson};

    /// types.ts の項目名と同じになるかを見るため、JSON にしたときの項目名を並べる
    fn keys<T: Serialize>(x: &T) -> Vec<String> {
        let Value::Map(map) = Value::serialized(x).unwrap() else {
            panic!("not a map");
        };
        let mut keys: Vec<String> = map
            .into_iter()
            .map(|(k, _)| k.into_text().unwrap())
            .collect();
        keys.sort();
        keys
    }

    fn sorted(names: &[&str]) -> Vec<String> {
        let mut v: Vec<String> = names.iter().map(|s| s.to_string()).collect();
        v.sort();
        v
    }

    fn state_without_content() -> LibraryState {
        LibraryState {
            library: 1,
            size: 1.0,
            checked: 0.0,
            found: false,
            found_books: 0,
            shiori: 0.0,
            per_sec: 0.0,
            trucks_per_sec: 0.0,
            sorters_per_sec: 0.0,
            per_tap: 1.0,
            tools: vec![],
            facilities: vec![],
            helpers: vec![],
            picked: vec![],
            shelf: vec![],
        }
    }

    #[test]
    fn field_names_match_types_ts() {
        assert_eq!(
            keys(&state_without_content()),
            sorted(&[
                "library",
                "size",
                "checked",
                "found",
                "found_books",
                "shiori",
                "per_sec",
                "trucks_per_sec",
                "sorters_per_sec",
                "per_tap",
                "tools",
                "facilities",
                "helpers",
                "picked",
                "shelf",
            ])
        );
        let tool = ToolView {
            id: Tool::Cart,
            count: 0,
            price: 15.0,
            now: 1.0,
            next: 3.0,
        };
        assert_eq!(
            keys(&tool),
            sorted(&["id", "count", "price", "now", "next"])
        );
        let helper = HelperView {
            id: "ab".into(),
            name: "さくら".into(),
            genre: Genre::Art,
            stars: 1,
            meets_to_next_star: None,
            per_sec: 1.0,
            leaves_in_secs: None,
            matching_books: 0,
            other_books: 0,
        };
        assert_eq!(
            keys(&helper),
            sorted(&[
                "id",
                "name",
                "genre",
                "stars",
                "meets_to_next_star",
                "per_sec",
                "leaves_in_secs",
                "matching_books",
                "other_books",
            ])
        );
        let book = PickedView {
            volume: Volume {
                series: 0,
                volume: 1,
            },
            on_shelf: false,
            left_after_shelving: 4,
            gives: vec![],
        };
        assert_eq!(
            keys(&book),
            sorted(&[
                "series",
                "volume",
                "on_shelf",
                "left_after_shelving",
                "gives"
            ])
        );
        let person = MetPerson {
            id: "ab".into(),
            name: "さくら".into(),
            genre: Genre::Law,
            first: true,
            stars_before: 1,
            stars: 1,
            meets_to_next_star: Some(2),
        };
        assert_eq!(
            keys(&person),
            sorted(&[
                "id",
                "name",
                "genre",
                "first",
                "stars_before",
                "stars",
                "meets_to_next_star",
            ])
        );
        let away = AwayReport {
            secs: 60,
            limit_secs: 100,
            capped: false,
            books: 1.0,
            library: 1,
            size: 1.0,
            checked_before: 0.0,
            checked: 1.0,
            helpers: vec![AwayHelper {
                id: "ab".into(),
                name: "さくら".into(),
                books: 1.0,
                left: false,
            }],
            trucks: 0.0,
            sorters: 0.0,
            met: vec![],
        };
        assert_eq!(
            keys(&away),
            sorted(&[
                "secs",
                "limit_secs",
                "capped",
                "books",
                "library",
                "size",
                "checked_before",
                "checked",
                "helpers",
                "trucks",
                "sorters",
                "met",
            ])
        );
        assert_eq!(
            keys(&away.helpers[0]),
            sorted(&["id", "name", "books", "left"])
        );
        let opened = LibraryOpened {
            state: state_without_content(),
            away: None,
        };
        assert_eq!(keys(&opened), sorted(&["state", "away"]));
        // 空は null になる(types.ts の `| null`)
        let Value::Map(map) = Value::serialized(&opened).unwrap() else {
            panic!()
        };
        assert!(
            map.iter()
                .any(|(k, v)| k.as_text() == Some("away") && v.is_null())
        );
    }
}
