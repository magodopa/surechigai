// スマホでは鍵をファイルに置かないので、Engine を開く関数は使われない
#[cfg_attr(mobile, allow(dead_code))]
mod backend;

use std::path::PathBuf;
use std::sync::Mutex;

use backend::{DeliveryItem, HistoryItem, Profile, StartupError, Status};
use surechigai_core::engine::Engine;
use surechigai_core::library::game::Volume;
use surechigai_core::library::report::AwayReport;
use surechigai_core::library::rules::{Facility, Tool};
use surechigai_core::library::view::{LibraryOpened, LibraryState, LibraryTapped, LibraryUpdate};
use tauri::{AppHandle, Manager, State};

/// 署名鍵をファイルに置くのはパソコンだけ(開発用)。スマホでは各 OS の安全な保管場所を使う(#7、#8)
#[cfg(desktop)]
fn data_dir(app: &AppHandle) -> Result<PathBuf, StartupError> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| StartupError::new(format!("データフォルダを取得できませんでした: {e}")))?;
    // 開発ビルドの見本の履歴が本番の保存先に残らないよう、フォルダを分ける
    Ok(if cfg!(debug_assertions) {
        dir.join("dev")
    } else {
        dir
    })
}

#[cfg(mobile)]
fn data_dir(_app: &AppHandle) -> Result<PathBuf, StartupError> {
    Err(StartupError::new(
        "この端末ではまだ使えません(署名鍵の保管場所を準備中です)".into(),
    ))
}

/// 起動時に Engine を開けなかったときは、その理由を持つ。鍵を作り直すと入れ替わる
struct AppState(Mutex<Result<Engine, StartupError>>);

impl AppState {
    fn with_engine<T>(&self, f: impl FnOnce(&Engine) -> Result<T, String>) -> Result<T, String> {
        match &*self.0.lock().unwrap() {
            Ok(engine) => f(engine),
            Err(e) => Err(e.message.clone()),
        }
    }
}

#[tauri::command]
fn get_startup_error(state: State<AppState>) -> Option<StartupError> {
    state.0.lock().unwrap().as_ref().err().cloned()
}

/// 鍵が読めないときだけ作り直す(読めている鍵を消さないように)。
/// 成功したら Engine を新しい鍵のものに入れ替える。失敗したときは今の状態のまま
#[tauri::command]
fn regenerate_key(app: AppHandle, state: State<AppState>) -> Result<(), String> {
    let mut current = state.0.lock().unwrap();
    if !matches!(&*current, Err(e) if e.key_unreadable) {
        return Err("署名鍵は読めているので、作り直しません".into());
    }
    let engine =
        backend::regenerate_key(&data_dir(&app).map_err(|e| e.message)?).map_err(|e| e.message)?;
    *current = Ok(engine);
    Ok(())
}

#[tauri::command]
fn get_profile(state: State<AppState>) -> Result<Profile, String> {
    state.with_engine(backend::profile)
}

#[tauri::command]
fn save_profile(state: State<AppState>, name: String, message: String) -> Result<(), String> {
    state.with_engine(|engine| backend::save_profile(engine, name, message))
}

#[tauri::command]
fn get_history(state: State<AppState>) -> Result<Vec<HistoryItem>, String> {
    state.with_engine(backend::history)
}

/// パソコンにはBLEの層がないので、ONにしても交換は動かない。スマホではBLEの層ができたら見直す(#7)
const BLE_UNAVAILABLE: Option<&str> = if cfg!(desktop) {
    Some("この環境では使えません")
} else {
    None
};

#[tauri::command]
fn get_status(state: State<AppState>) -> Result<Status, String> {
    state.with_engine(|engine| backend::status(engine, BLE_UNAVAILABLE))
}

/// 保存したあとの状態を返す
#[tauri::command]
fn set_enabled(state: State<AppState>, on: bool) -> Result<Status, String> {
    state.with_engine(|engine| {
        backend::set_enabled(engine, on)?;
        backend::status(engine, BLE_UNAVAILABLE)
    })
}

#[tauri::command]
fn get_deliveries(state: State<AppState>) -> Result<Vec<DeliveryItem>, String> {
    state.with_engine(backend::deliveries)
}

#[tauri::command]
fn load_game(state: State<AppState>) -> Result<Option<String>, String> {
    state.with_engine(backend::load_game)
}

#[tauri::command]
fn save_game(state: State<AppState>, json: String) -> Result<(), String> {
    state.with_engine(|engine| backend::save_game(engine, json))
}

// ミニゲーム「書庫のさがしもの」。どれも今の時刻まで進めてから処理する
#[tauri::command]
fn library_open(state: State<AppState>) -> Result<LibraryOpened, String> {
    state.with_engine(|engine| {
        engine
            .library_open(backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_state(state: State<AppState>) -> Result<LibraryUpdate, String> {
    state.with_engine(|engine| {
        engine
            .library_state(backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_away(state: State<AppState>) -> Result<Option<AwayReport>, String> {
    state.with_engine(|engine| {
        engine
            .library_away(backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_tap(state: State<AppState>, count: u32) -> Result<LibraryTapped, String> {
    state.with_engine(|engine| {
        engine
            .library_tap(count, backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_buy_tool(state: State<AppState>, tool: Tool) -> Result<LibraryState, String> {
    state.with_engine(|engine| {
        engine
            .library_buy_tool(tool, backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_buy_facility(
    state: State<AppState>,
    facility: Facility,
) -> Result<LibraryState, String> {
    state.with_engine(|engine| {
        engine
            .library_buy_facility(facility, backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_shelve(state: State<AppState>, series: u8, volume: u8) -> Result<LibraryState, String> {
    state.with_engine(|engine| {
        engine
            .library_shelve(Volume { series, volume }, backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_give(
    state: State<AppState>,
    series: u8,
    volume: u8,
    helper_id: String,
) -> Result<LibraryState, String> {
    state.with_engine(|engine| {
        engine
            .library_give(Volume { series, volume }, &helper_id, backend::now_secs())
            .map_err(backend::storage_error)
    })
}

#[tauri::command]
fn library_next(state: State<AppState>) -> Result<LibraryState, String> {
    state.with_engine(|engine| {
        engine
            .library_next(backend::now_secs())
            .map_err(backend::storage_error)
    })
}

// Kotlin の Engine が、Tauri と同じ .so の中の core を使えるようにする
#[cfg(target_os = "android")]
surechigai_core::uniffi_reexport_scaffolding!();

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let engine = data_dir(app.handle()).and_then(|dir| backend::open_engine(&dir));
            app.manage(AppState(Mutex::new(engine)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_startup_error,
            regenerate_key,
            get_profile,
            save_profile,
            get_history,
            get_status,
            set_enabled,
            get_deliveries,
            load_game,
            save_game,
            library_open,
            library_state,
            library_away,
            library_tap,
            library_buy_tool,
            library_buy_facility,
            library_shelve,
            library_give,
            library_next
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| match event {
            // Android は標準だと最後の画面が閉じたらプロセスごと終了し、常駐サービスも止まる。
            // パソコンはウィンドウを閉じたら終了する今の動作のまま
            #[cfg(target_os = "android")]
            tauri::RunEvent::ExitRequested {
                api, code: None, ..
            } => api.prevent_exit(),
            // プロセスが生きたまま開き直されたら、新しい Activity に画面を作り直す
            #[cfg(target_os = "android")]
            tauri::RunEvent::ActivityRequested { activity_id, .. } => {
                let window =
                    tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::default())
                        .activity_id(activity_id)
                        .build();
                if let Err(e) = window {
                    eprintln!("画面を作り直せませんでした: {e}");
                }
            }
            _ => {
                let _ = (app, event);
            }
        });
}
