use rusqlite::types::Type;
use rusqlite::{Connection, OptionalExtension, params};

use crate::card::Card;
use crate::library::game::Game;

/// 同じ相手を「新しいすれ違い」として扱い直すまでの秒数
pub const REENCOUNTER_SECS: u64 = 6 * 60 * 60;

/// 時刻が SQLite の整数(i64)に収まらない場合もここに入る
#[derive(Debug, thiserror::Error)]
#[error(transparent)]
pub struct StoreError(#[from] rusqlite::Error);

/// rusqlite は u64 を直接扱えないので、収まらない値はエラーにして変換する
fn to_sql_int(v: u64) -> rusqlite::Result<i64> {
    i64::try_from(v).map_err(|e| rusqlite::Error::ToSqlConversionFailure(e.into()))
}

/// 時刻や回数(0以上の整数)を読む
fn get_secs(row: &rusqlite::Row, index: usize) -> rusqlite::Result<u64> {
    let v: i64 = row.get(index)?;
    u64::try_from(v).map_err(|_| rusqlite::Error::IntegralValueOutOfRange(index, v))
}

/// すれ違い履歴の1人分。Encounter は Mac 版の Swift の型と名前が重なるので避けている
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
pub struct HistoryEntry {
    pub public_key: Vec<u8>,
    pub name: String,
    pub message: String,
    pub first_seen_secs: u64,
    pub last_seen_secs: u64,
    pub count: u64,
}

/// すれ違った相手が届けてくれた材料1つ分
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
pub struct Delivery {
    pub id: u64,
    pub public_key: Vec<u8>,
    pub ingredient: String,
    pub received_at_secs: u64,
}

/// プロフィール・ON/OFF・すれ違い履歴・ミニゲームの保存先
pub struct Store {
    db: Connection,
}

impl Store {
    /// path が None ならメモリ上の DB(終了すると消える)
    pub fn open(path: Option<&str>) -> Result<Self, StoreError> {
        let db = match path {
            Some(path) => Connection::open(path)?,
            None => Connection::open_in_memory()?,
        };
        // profile と settings と game_state と library_game は id = 1 の1行だけ持つ
        db.execute_batch(
            "CREATE TABLE IF NOT EXISTS profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                name TEXT NOT NULL,
                message TEXT NOT NULL,
                icon BLOB NOT NULL
            );
            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                enabled INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS encounters (
                public_key BLOB PRIMARY KEY,
                name TEXT NOT NULL,
                message TEXT NOT NULL,
                first_seen INTEGER NOT NULL,
                last_seen INTEGER NOT NULL,
                count INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS deliveries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                public_key BLOB NOT NULL,
                ingredient TEXT NOT NULL,
                received_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS game_state (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS library_game (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                state BLOB NOT NULL
            );",
        )?;
        Ok(Self { db })
    }

    /// 書庫のゲームの保存。まだ始めていなければ None
    pub fn library_game(&self) -> Result<Option<Game>, StoreError> {
        let bytes: Option<Vec<u8>> = self
            .db
            .query_row("SELECT state FROM library_game WHERE id = 1", [], |row| {
                row.get(0)
            })
            .optional()?;
        bytes
            .map(|bytes| {
                ciborium::from_reader(&bytes[..])
                    .map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, Type::Blob, e.into()))
            })
            .transpose()
            .map_err(StoreError)
    }

    pub fn set_library_game(&self, game: &Game) -> Result<(), StoreError> {
        let mut bytes = vec![];
        ciborium::into_writer(game, &mut bytes)
            .map_err(|e| rusqlite::Error::ToSqlConversionFailure(e.into()))?;
        self.db.execute(
            "INSERT OR REPLACE INTO library_game (id, state) VALUES (1, ?1)",
            [bytes],
        )?;
        Ok(())
    }

    pub fn set_profile(&self, card: &Card) -> Result<(), StoreError> {
        self.db.execute(
            "INSERT OR REPLACE INTO profile (id, name, message, icon) VALUES (1, ?1, ?2, ?3)",
            params![card.name, card.message, card.icon],
        )?;
        Ok(())
    }

    pub fn profile(&self) -> Result<Option<Card>, StoreError> {
        Ok(self
            .db
            .query_row(
                "SELECT name, message, icon FROM profile WHERE id = 1",
                [],
                |row| {
                    Ok(Card {
                        name: row.get(0)?,
                        message: row.get(1)?,
                        icon: row.get(2)?,
                    })
                },
            )
            .optional()?)
    }

    pub fn set_enabled(&self, enabled: bool) -> Result<(), StoreError> {
        self.db.execute(
            "INSERT OR REPLACE INTO settings (id, enabled) VALUES (1, ?1)",
            [enabled],
        )?;
        Ok(())
    }

    /// 未設定なら OFF
    pub fn enabled(&self) -> Result<bool, StoreError> {
        Ok(self
            .db
            .query_row("SELECT enabled FROM settings WHERE id = 1", [], |row| {
                row.get(0)
            })
            .optional()?
            .unwrap_or(false))
    }

    /// 受け取ったカードを履歴に記録し、新しいすれ違いなら true を返す。
    /// 前回の受信から REENCOUNTER_SECS 以上空いたときだけ回数を増やし、材料(ingredient)を1つ届ける
    pub fn record_encounter(
        &self,
        public_key: &[u8; 32],
        card: &Card,
        ingredient: &str,
        now_secs: u64,
    ) -> Result<bool, StoreError> {
        // 履歴の回数と届いた材料の数がずれないよう、まとめて書き込む
        let tx = self.db.unchecked_transaction()?;
        let last_seen: Option<u64> = tx
            .query_row(
                "SELECT last_seen FROM encounters WHERE public_key = ?1",
                [public_key],
                |row| get_secs(row, 0),
            )
            .optional()?;
        // 時計が戻っても新規扱いにしない
        let is_new = last_seen.is_none_or(|t| now_secs.saturating_sub(t) >= REENCOUNTER_SECS);
        let now = to_sql_int(now_secs)?;
        tx.execute(
            "INSERT INTO encounters (public_key, name, message, first_seen, last_seen, count)
             VALUES (?1, ?2, ?3, ?4, ?4, 1)
             ON CONFLICT (public_key) DO UPDATE SET
                name = excluded.name,
                message = excluded.message,
                last_seen = excluded.last_seen,
                count = count + ?5",
            params![public_key, card.name, card.message, now, is_new],
        )?;
        if is_new {
            tx.execute(
                "INSERT INTO deliveries (public_key, ingredient, received_at) VALUES (?1, ?2, ?3)",
                params![public_key, ingredient, now],
            )?;
        }
        tx.commit()?;
        Ok(is_new)
    }

    /// 最終受信が新しい順
    pub fn history(&self) -> Result<Vec<HistoryEntry>, StoreError> {
        let mut stmt = self.db.prepare(
            "SELECT public_key, name, message, first_seen, last_seen, count
             FROM encounters ORDER BY last_seen DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(HistoryEntry {
                public_key: row.get(0)?,
                name: row.get(1)?,
                message: row.get(2)?,
                first_seen_secs: get_secs(row, 3)?,
                last_seen_secs: get_secs(row, 4)?,
                count: get_secs(row, 5)?,
            })
        })?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    /// 届いた順
    pub fn deliveries(&self) -> Result<Vec<Delivery>, StoreError> {
        let mut stmt = self.db.prepare(
            "SELECT id, public_key, ingredient, received_at FROM deliveries ORDER BY id",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Delivery {
                id: get_secs(row, 0)?,
                public_key: row.get(1)?,
                ingredient: row.get(2)?,
                received_at_secs: get_secs(row, 3)?,
            })
        })?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    /// 中身は画面が決める JSON で、ここでは解釈しない
    pub fn set_game_state(&self, json: &str) -> Result<(), StoreError> {
        self.db.execute(
            "INSERT OR REPLACE INTO game_state (id, json) VALUES (1, ?1)",
            [json],
        )?;
        Ok(())
    }

    pub fn game_state(&self) -> Result<Option<String>, StoreError> {
        Ok(self
            .db
            .query_row("SELECT json FROM game_state WHERE id = 1", [], |row| {
                row.get(0)
            })
            .optional()?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::rules::MAX_AMOUNT;

    #[test]
    fn time_beyond_i64_is_an_error() {
        let store = Store::open(None).unwrap();
        let card = Card {
            name: "あ".into(),
            message: "".into(),
            icon: vec![],
        };
        assert!(
            store
                .record_encounter(&[1; 32], &card, "milk", u64::MAX)
                .is_err()
        );
        assert!(store.history().unwrap().is_empty());
        assert!(store.deliveries().unwrap().is_empty());
    }

    #[test]
    fn library_game_round_trips_at_library_700() {
        let store = Store::open(None).unwrap();
        assert_eq!(store.library_game().unwrap(), None);
        let mut game = Game::new(1, &[], 0);
        while game.library < 700 {
            game.add_books(MAX_AMOUNT);
            assert!(game.next_library());
        }
        game.add_books(MAX_AMOUNT);
        store.set_library_game(&game).unwrap();
        let loaded = store.library_game().unwrap().unwrap();
        assert_eq!(loaded, game);
        assert!(loaded.checked.is_finite() && loaded.target.is_finite());
    }

    #[test]
    fn unreadable_library_game_is_an_error() {
        let store = Store::open(None).unwrap();
        store
            .db
            .execute("INSERT INTO library_game (id, state) VALUES (1, x'ff')", [])
            .unwrap();
        assert!(store.library_game().is_err());
    }

    #[test]
    fn enabled_defaults_to_off() {
        assert!(!Store::open(None).unwrap().enabled().unwrap());
    }

    #[test]
    fn only_new_encounters_deliver_an_ingredient() {
        let store = Store::open(None).unwrap();
        let card = Card {
            name: "あ".into(),
            message: "".into(),
            icon: vec![],
        };
        let deliveries = || -> Vec<_> {
            store
                .deliveries()
                .unwrap()
                .into_iter()
                .map(|d| (d.public_key, d.ingredient, d.received_at_secs))
                .collect()
        };
        assert!(
            store
                .record_encounter(&[1; 32], &card, "milk", 1000)
                .unwrap()
        );
        assert_eq!(deliveries(), [(vec![1; 32], "milk".to_string(), 1000)]);

        let again = 1000 + REENCOUNTER_SECS - 1;
        assert!(
            !store
                .record_encounter(&[1; 32], &card, "honey", again)
                .unwrap()
        );
        assert_eq!(deliveries().len(), 1);

        let later = again + REENCOUNTER_SECS;
        assert!(
            store
                .record_encounter(&[1; 32], &card, "egg", later)
                .unwrap()
        );
        assert_eq!(
            deliveries(),
            [
                (vec![1; 32], "milk".to_string(), 1000),
                (vec![1; 32], "egg".to_string(), later),
            ]
        );
    }

    #[test]
    fn game_state_is_none_until_saved_and_overwritten_by_next_save() {
        let store = Store::open(None).unwrap();
        assert_eq!(store.game_state().unwrap(), None);
        store.set_game_state(r#"{"coins":1}"#).unwrap();
        store.set_game_state(r#"{"coins":2}"#).unwrap();
        assert_eq!(
            store.game_state().unwrap().as_deref(),
            Some(r#"{"coins":2}"#)
        );
    }
}
