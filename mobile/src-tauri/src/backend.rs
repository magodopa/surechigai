//! Tauri に依存しない部分。core の Engine を開き、画面向けの形に変換する

use std::collections::HashMap;
use std::fs;
use std::io::ErrorKind;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;
use surechigai_core::engine::{Engine, EngineError, generate_secret_key};

const KEY_FILE: &str = "secret.key";
const DB_FILE: &str = "surechigai.db";

/// 開発ビルドで履歴が空のときに入れる見本(名前、ひとこと)
const SAMPLES: [(&str, &str); 3] = [
    ("さくら", "こんにちは!"),
    ("はると", "散歩中です"),
    ("みお", ""),
];

#[derive(Serialize)]
pub struct Profile {
    pub name: String,
    pub message: String,
}

#[derive(Serialize)]
pub struct HistoryItem {
    /// 相手の公開鍵(16進)
    pub id: String,
    pub name: String,
    pub message: String,
    pub last_seen_secs: u64,
    pub count: u64,
}

#[derive(Serialize)]
pub struct DeliveryItem {
    pub id: u64,
    /// 届けてくれた相手の公開鍵(16進)。HistoryItem の id と同じ
    pub from_id: String,
    /// 履歴にいなければ空
    pub from_name: String,
    pub ingredient: String,
    pub received_at_secs: u64,
}

/// Engine を開けなかった理由。画面に出す日本語の文を持つ
#[derive(Serialize, Clone, Debug)]
pub struct StartupError {
    pub message: String,
    /// 署名鍵が読めないせいで開けないとき true。作り直せば開ける
    pub key_unreadable: bool,
}

impl StartupError {
    pub fn new(message: String) -> Self {
        Self {
            message,
            key_unreadable: false,
        }
    }

    fn key_unreadable(message: String) -> Self {
        Self {
            message,
            key_unreadable: true,
        }
    }
}

/// データフォルダの署名鍵と DB で Engine を開く
pub fn open_engine(data_dir: &Path) -> Result<Engine, StartupError> {
    fs::create_dir_all(data_dir)
        .map_err(|e| StartupError::new(format!("データフォルダを作れませんでした: {e}")))?;
    let key = load_or_create_key(&data_dir.join(KEY_FILE))?;
    open_with_key(data_dir, key)
}

/// 読めない署名鍵を新しいものに替えて開く。
/// 一時的に読めないだけかもしれないので、古い鍵は消さずに残す。
/// 前に退避した鍵を上書きしないよう、退避先の名前に時刻を付ける
pub fn regenerate_key(data_dir: &Path) -> Result<Engine, StartupError> {
    let key_path = data_dir.join(KEY_FILE);
    // 作り直しに失敗してすぐやり直しても重ならないよう、ナノ秒まで付ける
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    let backup = data_dir.join(format!("{KEY_FILE}.old-{nanos}"));
    match fs::rename(&key_path, backup) {
        Err(e) if e.kind() != ErrorKind::NotFound => {
            return Err(StartupError::new(format!(
                "古い署名鍵を退避できませんでした: {e}"
            )));
        }
        _ => {}
    }
    let key = generate_secret_key();
    fs::write(&key_path, &key)
        .map_err(|e| StartupError::new(format!("署名鍵を保存できませんでした: {e}")))?;
    open_with_key(data_dir, key)
}

fn open_with_key(data_dir: &Path, key: Vec<u8>) -> Result<Engine, StartupError> {
    let db_path = data_dir.join(DB_FILE).to_string_lossy().into_owned();
    let engine = Engine::new(key, Some(db_path)).map_err(|e| match e {
        EngineError::InvalidKey => {
            StartupError::key_unreadable(format!("署名鍵({KEY_FILE})が32バイトではありません"))
        }
        e => StartupError::new(format!("保存先を開けませんでした: {e}")),
    })?;
    if cfg!(debug_assertions) {
        add_samples_if_empty(&engine, now_secs())
            .map_err(|e| StartupError::new(format!("見本を作れませんでした: {e}")))?;
    }
    Ok(engine)
}

/// ponytail: 鍵は暗号化しない平文のファイル。パソコン(開発用)でだけ使い、
/// スマホでは各 OS の安全な保管場所(Keychain / Keystore)を使う予定
fn load_or_create_key(path: &Path) -> Result<Vec<u8>, StartupError> {
    match fs::read(path) {
        Ok(key) => Ok(key),
        Err(e) if e.kind() == ErrorKind::NotFound => {
            let key = generate_secret_key();
            fs::write(path, &key)
                .map_err(|e| StartupError::new(format!("署名鍵を保存できませんでした: {e}")))?;
            Ok(key)
        }
        Err(e) => Err(StartupError::key_unreadable(format!(
            "署名鍵を読めませんでした: {e}"
        ))),
    }
}

/// 別の Engine のカードを受信させて作るので、core に見本用の関数は要らない
fn add_samples_if_empty(engine: &Engine, now: u64) -> Result<(), EngineError> {
    if !engine.history()?.is_empty() {
        return Ok(());
    }
    for (i, (name, message)) in (1u64..).zip(SAMPLES) {
        let sender = Engine::new(generate_secret_key(), None)?;
        sender.set_profile(name.into(), message.into(), vec![])?;
        for chunk in sender.outgoing_chunks(100)? {
            engine.receive_chunk(format!("sample-{i}"), chunk, now.saturating_sub(i * 900))?;
        }
    }
    Ok(())
}

pub fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
}

pub fn profile(engine: &Engine) -> Result<Profile, String> {
    let card = engine.profile().map_err(storage_error)?;
    Ok(card.map_or(
        Profile {
            name: String::new(),
            message: String::new(),
        },
        |c| Profile {
            name: c.name,
            message: c.message,
        },
    ))
}

/// アイコンは画面から編集しないので、保存済みのものを引き継ぐ
pub fn save_profile(engine: &Engine, name: String, message: String) -> Result<(), String> {
    if name.trim().is_empty() && engine.enabled().map_err(storage_error)? {
        return Err("ONの間は名前を空にできません".into());
    }
    let icon = engine
        .profile()
        .map_err(storage_error)?
        .map_or_else(Vec::new, |c| c.icon);
    engine
        .set_profile(name, message, icon)
        .map_err(|e| match e {
            EngineError::NameTooLong => "名前は40文字までです".into(),
            EngineError::MessageTooLong => "ひとことは140文字までです".into(),
            e => format!("保存できませんでした: {e}"),
        })
}

pub fn history(engine: &Engine) -> Result<Vec<HistoryItem>, String> {
    let entries = engine.history().map_err(storage_error)?;
    Ok(entries
        .into_iter()
        .map(|e| HistoryItem {
            id: hex(&e.public_key),
            name: e.name,
            message: e.message,
            last_seen_secs: e.last_seen_secs,
            count: e.count,
        })
        .collect())
}

/// 名前は届いたときではなく、履歴にある最新のものを出す
pub fn deliveries(engine: &Engine) -> Result<Vec<DeliveryItem>, String> {
    let names: HashMap<_, _> = engine
        .history()
        .map_err(storage_error)?
        .into_iter()
        .map(|e| (e.public_key, e.name))
        .collect();
    let deliveries = engine.deliveries().map_err(storage_error)?;
    Ok(deliveries
        .into_iter()
        .map(|d| DeliveryItem {
            id: d.id,
            from_id: hex(&d.public_key),
            from_name: names.get(&d.public_key).cloned().unwrap_or_default(),
            ingredient: d.ingredient,
            received_at_secs: d.received_at_secs,
        })
        .collect())
}

pub fn load_game(engine: &Engine) -> Result<Option<String>, String> {
    engine.load_game().map_err(storage_error)
}

pub fn save_game(engine: &Engine, json: String) -> Result<(), String> {
    engine
        .save_game(json)
        .map_err(|e| format!("保存できませんでした: {e}"))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

#[derive(Serialize)]
pub struct Status {
    /// 保存してあるONかOFFかの設定
    pub enabled: bool,
    /// ONなのに交換が動いていない理由(トグルの下に出す)
    pub reason: Option<String>,
}

/// Android の交換サービスが返す問題のコードを、トグルの下に出す文にする。問題がなければ None
pub fn exchange_reason(problem: Option<&str>) -> Option<String> {
    let text = match problem? {
        "PERMISSION_DENIED" => "Bluetoothの権限がありません。端末の設定で許可してください",
        "BLUETOOTH_OFF" => "Bluetoothがオフです。オンにしてください",
        "ADVERTISE_UNSUPPORTED" => "この端末はBluetoothでカードを送れません",
        "ADVERTISE_FAILED" => "Bluetoothでカードを送り始められませんでした",
        "SCAN_FAILED" => "Bluetoothで相手を探し始められませんでした",
        "NOT_RUNNING" => "すれちがい通信が止まっています",
        other => return Some(format!("すれちがい通信が動いていません({other})")),
    };
    Some(text.into())
}

/// `unavailable` はBLEが使えない・動いていない理由(パソコンの「使えません」、Android の exchange_reason など)
pub fn status(engine: &Engine, unavailable: Option<&str>) -> Result<Status, String> {
    let enabled = engine.enabled().map_err(storage_error)?;
    Ok(Status {
        enabled,
        reason: unavailable.filter(|_| enabled).map(String::from),
    })
}

pub fn set_enabled(engine: &Engine, on: bool) -> Result<(), String> {
    if on && profile(engine)?.name.trim().is_empty() {
        return Err("名前を入れてからONにしてください".into());
    }
    engine
        .set_enabled(on)
        .map_err(|e| format!("保存できませんでした: {e}"))
}

pub fn storage_error(e: EngineError) -> String {
    format!("読み込めませんでした: {e}")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn memory_engine() -> Engine {
        Engine::new(generate_secret_key(), None).unwrap()
    }

    #[test]
    fn key_file_is_created_once_and_reused() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(KEY_FILE);
        let first = load_or_create_key(&path).unwrap();
        assert_eq!(first.len(), 32);
        assert_eq!(load_or_create_key(&path).unwrap(), first);
    }

    #[test]
    fn wrong_size_key_is_reported_and_left_alone() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join(KEY_FILE), [1, 2, 3]).unwrap();
        let err = open_engine(dir.path()).err().unwrap();
        assert!(err.message.contains("32バイト"));
        assert!(err.key_unreadable);
        assert_eq!(fs::read(dir.path().join(KEY_FILE)).unwrap(), [1, 2, 3]);
    }

    #[test]
    fn regenerate_keeps_old_key_and_new_key_is_reused() {
        let dir = tempfile::tempdir().unwrap();
        let key_path = dir.path().join(KEY_FILE);
        fs::write(&key_path, [1, 2, 3]).unwrap();
        regenerate_key(dir.path()).unwrap();
        let backups: Vec<_> = fs::read_dir(dir.path())
            .unwrap()
            .map(|e| e.unwrap().path())
            .filter(|p| p.to_string_lossy().contains("secret.key.old-"))
            .collect();
        assert_eq!(backups.len(), 1);
        assert_eq!(fs::read(&backups[0]).unwrap(), [1, 2, 3]);
        let new_key = fs::read(&key_path).unwrap();
        assert_eq!(new_key.len(), 32);
        open_engine(dir.path()).unwrap();
        assert_eq!(fs::read(&key_path).unwrap(), new_key);
    }

    #[test]
    fn samples_are_added_only_to_empty_history() {
        let e = memory_engine();
        add_samples_if_empty(&e, 100_000).unwrap();
        add_samples_if_empty(&e, 100_000).unwrap();
        let items = history(&e).unwrap();
        let names: Vec<_> = items.iter().map(|i| i.name.as_str()).collect();
        assert_eq!(names, ["さくら", "はると", "みお"]);
        assert_eq!(items[0].id.len(), 64);
    }

    #[test]
    fn deliveries_carry_sender_id_and_name() {
        let e = memory_engine();
        add_samples_if_empty(&e, 100_000).unwrap();
        let ids: Vec<_> = history(&e).unwrap().into_iter().map(|i| i.id).collect();
        let items = deliveries(&e).unwrap();
        let names: Vec<_> = items.iter().map(|d| d.from_name.as_str()).collect();
        assert_eq!(names, ["さくら", "はると", "みお"]);
        assert_eq!(items[0].from_id, ids[0]);
        assert_eq!(items[0].received_at_secs, 100_000 - 900);
    }

    #[test]
    fn game_state_round_trip() {
        let e = memory_engine();
        assert_eq!(load_game(&e).unwrap(), None);
        save_game(&e, r#"{"coins":3}"#.into()).unwrap();
        assert_eq!(load_game(&e).unwrap().as_deref(), Some(r#"{"coins":3}"#));
    }

    #[test]
    fn profile_round_trip_and_error_messages() {
        let e = memory_engine();
        assert_eq!(profile(&e).unwrap().name, "");
        save_profile(&e, "あ".into(), "よろしく".into()).unwrap();
        assert_eq!(profile(&e).unwrap().message, "よろしく");
        assert_eq!(
            save_profile(&e, "あ".repeat(41), String::new()),
            Err("名前は40文字までです".into())
        );
        assert_eq!(
            save_profile(&e, String::new(), "い".repeat(141)),
            Err("ひとことは140文字までです".into())
        );
        assert_eq!(profile(&e).unwrap().name, "あ");
    }

    #[test]
    fn cannot_turn_on_without_a_name() {
        let e = memory_engine();
        let err = Err("名前を入れてからONにしてください".to_string());
        assert_eq!(set_enabled(&e, true), err);
        save_profile(&e, "  ".into(), String::new()).unwrap();
        assert_eq!(set_enabled(&e, true), err);
        save_profile(&e, "あ".into(), String::new()).unwrap();
        set_enabled(&e, true).unwrap();
        assert!(status(&e, None).unwrap().enabled);
    }

    #[test]
    fn status_reason_appears_only_when_on() {
        let e = memory_engine();
        save_profile(&e, "あ".into(), String::new()).unwrap();
        assert_eq!(status(&e, Some("理由")).unwrap().reason, None);
        set_enabled(&e, true).unwrap();
        assert_eq!(
            status(&e, Some("理由")).unwrap().reason.as_deref(),
            Some("理由")
        );
        assert_eq!(status(&e, None).unwrap().reason, None);
    }

    #[test]
    fn exchange_problem_codes_become_sentences() {
        assert_eq!(exchange_reason(None), None);
        for code in [
            "PERMISSION_DENIED",
            "BLUETOOTH_OFF",
            "ADVERTISE_UNSUPPORTED",
            "ADVERTISE_FAILED",
            "SCAN_FAILED",
            "NOT_RUNNING",
        ] {
            let text = exchange_reason(Some(code)).unwrap();
            assert!(!text.contains(code), "{code} が文になっていない: {text}");
        }
        // 知らないコードも、理由なしにはせずコードを添えて出す
        assert!(exchange_reason(Some("NEW")).unwrap().contains("NEW"));
    }

    #[test]
    fn empty_name_is_rejected_only_while_on() {
        let e = memory_engine();
        save_profile(&e, "あ".into(), String::new()).unwrap();
        save_profile(&e, String::new(), String::new()).unwrap();
        save_profile(&e, "あ".into(), String::new()).unwrap();
        set_enabled(&e, true).unwrap();
        assert_eq!(
            save_profile(&e, " ".into(), String::new()),
            Err("ONの間は名前を空にできません".into())
        );
        assert_eq!(profile(&e).unwrap().name, "あ");
    }
}
