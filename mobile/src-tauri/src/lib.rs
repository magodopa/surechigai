// スマホでは鍵をファイルに置かないので、Engine を開く関数は使われない
#[cfg_attr(mobile, allow(dead_code))]
mod backend;

use backend::{HistoryItem, Profile, Status};
use surechigai_core::engine::Engine;
use tauri::{Manager, State};

/// 署名鍵をファイルに置くのはパソコンだけ(開発用)。スマホでは各 OS の安全な保管場所を使う(#7、#8)
#[cfg(desktop)]
fn open_engine(app: &tauri::App) -> Result<Engine, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("データフォルダを取得できませんでした: {e}"))?;
    // 開発ビルドの見本の履歴が本番の保存先に残らないよう、フォルダを分ける
    let dir = if cfg!(debug_assertions) {
        dir.join("dev")
    } else {
        dir
    };
    backend::open_engine(&dir)
}

#[cfg(mobile)]
fn open_engine(_app: &tauri::App) -> Result<Engine, String> {
    Err("この端末ではまだ使えません(署名鍵の保管場所を準備中です)".into())
}

/// 起動時に Engine を開けなかったときは、その理由を持つ
struct AppState(Result<Engine, String>);

impl AppState {
    fn engine(&self) -> Result<&Engine, String> {
        self.0.as_ref().map_err(|e| e.clone())
    }
}

#[tauri::command]
fn get_startup_error(state: State<AppState>) -> Option<String> {
    state.0.as_ref().err().cloned()
}

#[tauri::command]
fn get_profile(state: State<AppState>) -> Result<Profile, String> {
    backend::profile(state.engine()?)
}

#[tauri::command]
fn save_profile(state: State<AppState>, name: String, message: String) -> Result<(), String> {
    backend::save_profile(state.engine()?, name, message)
}

#[tauri::command]
fn get_history(state: State<AppState>) -> Result<Vec<HistoryItem>, String> {
    backend::history(state.engine()?)
}

/// パソコンにはBLEの層がないので、ONにしても交換は動かない。スマホではBLEの層ができたら見直す(#7)
const BLE_UNAVAILABLE: Option<&str> = if cfg!(desktop) {
    Some("この環境では使えません")
} else {
    None
};

#[tauri::command]
fn get_status(state: State<AppState>) -> Result<Status, String> {
    backend::status(state.engine()?, BLE_UNAVAILABLE)
}

/// 保存したあとの状態を返す
#[tauri::command]
fn set_enabled(state: State<AppState>, on: bool) -> Result<Status, String> {
    let engine = state.engine()?;
    backend::set_enabled(engine, on)?;
    backend::status(engine, BLE_UNAVAILABLE)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let engine = open_engine(app);
            app.manage(AppState(engine));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_startup_error,
            get_profile,
            save_profile,
            get_history,
            get_status,
            set_enabled
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
