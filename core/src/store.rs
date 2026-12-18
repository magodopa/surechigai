use rusqlite::{Connection, OptionalExtension, params};

use crate::card::Card;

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

/// プロフィール・ON/OFF・すれ違い履歴の保存先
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
        // profile と settings は id = 1 の1行だけ持つ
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
            );",
        )?;
        Ok(Self { db })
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
    /// 前回の受信から REENCOUNTER_SECS 以上空いたときだけ回数を増やす
    pub fn record_encounter(
        &self,
        public_key: &[u8; 32],
        card: &Card,
        now_secs: u64,
    ) -> Result<bool, StoreError> {
        let last_seen: Option<u64> = self
            .db
            .query_row(
                "SELECT last_seen FROM encounters WHERE public_key = ?1",
                [public_key],
                |row| get_secs(row, 0),
            )
            .optional()?;
        // 時計が戻っても新規扱いにしない
        let is_new = last_seen.is_none_or(|t| now_secs.saturating_sub(t) >= REENCOUNTER_SECS);
        self.db.execute(
            "INSERT INTO encounters (public_key, name, message, first_seen, last_seen, count)
             VALUES (?1, ?2, ?3, ?4, ?4, 1)
             ON CONFLICT (public_key) DO UPDATE SET
                name = excluded.name,
                message = excluded.message,
                last_seen = excluded.last_seen,
                count = count + ?5",
            params![
                public_key,
                card.name,
                card.message,
                to_sql_int(now_secs)?,
                is_new
            ],
        )?;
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
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn time_beyond_i64_is_an_error() {
        let store = Store::open(None).unwrap();
        let card = Card {
            name: "あ".into(),
            message: "".into(),
            icon: vec![],
        };
        assert!(store.record_encounter(&[1; 32], &card, u64::MAX).is_err());
        assert!(store.history().unwrap().is_empty());
    }

    #[test]
    fn enabled_defaults_to_off() {
        assert!(!Store::open(None).unwrap().enabled().unwrap());
    }
}
