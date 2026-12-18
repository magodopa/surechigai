// スマホでは鍵をファイルに置かないので、Engine を開く関数は使われない
#[cfg_attr(mobile, allow(dead_code))]
mod backend;
mod platform;

use std::sync::{Arc, Mutex};

use backend::{DeliveryItem, HistoryItem, Profile, StartupError, Status};
use surechigai_core::engine::Engine;
use surechigai_core::library::game::Volume;
use surechigai_core::library::report::AwayReport;
use surechigai_core::library::rules::{Facility, Tool};
use surechigai_core::library::view::{LibraryOpened, LibraryState, LibraryTapped, LibraryUpdate};
use tauri::{AppHandle, Manager, State};

/// 起動時に Engine を開けなかったときは、その理由を持つ。鍵を作り直すと入れ替わる
struct AppState(Mutex<Result<Arc<Engine>, StartupError>>);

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
    *current = Ok(platform::regenerate_key(&app).map_err(|e| e.message)?);
    drop(current);
    // 設定がONのままなら、起動時に開けず見送った通信を始める
    tauri::async_runtime::spawn_blocking(move || resume_exchange(&app));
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

/// ONなのに交換が動いていない理由。パソコンにはBLEの層がない。iOS はまだ使えない(起動時に止まる)
fn unavailable_reason(app: &AppHandle) -> Option<String> {
    if cfg!(desktop) {
        Some("この環境では使えません".into())
    } else if cfg!(target_os = "android") {
        match platform::exchange(app, "exchangeStatus") {
            Ok(problem) => backend::exchange_reason(problem.as_deref()),
            Err(e) => Some(format!("すれちがい通信の状態を読めませんでした: {e}")),
        }
    } else {
        None
    }
}

#[tauri::command]
async fn get_status(app: AppHandle, state: State<'_, AppState>) -> Result<Status, String> {
    let reason = unavailable_reason(&app);
    state.with_engine(|engine| backend::status(engine, reason.as_deref()))
}

/// 保存したあとの状態を返す。権限のダイアログを待つので async にして、待つ間は Engine をつかまない
#[tauri::command]
async fn set_enabled(
    app: AppHandle,
    state: State<'_, AppState>,
    on: bool,
) -> Result<Status, String> {
    state.with_engine(|engine| backend::set_enabled(engine, on))?;
    if cfg!(target_os = "android") {
        let command = if on { "startExchange" } else { "stopExchange" };
        let failure = match platform::exchange(&app, command) {
            Err(e) => Some(format!("すれちがい通信を切りかえられませんでした: {e}")),
            Ok(Some(p)) if on && p == "PERMISSION_DENIED" => {
                Some("Bluetoothの権限がないのでONにできません。端末の設定で許可してください".into())
            }
            Ok(_) => None,
        };
        if let Some(message) = failure {
            // 切りかえられなかったので、設定をOFFにしておく(ONのまま動いていない状態にしない)
            state.with_engine(|engine| backend::set_enabled(engine, false))?;
            return Err(message);
        }
    }
    get_status(app, state).await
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

/// 保存した設定がONなのに動いていないとき(端末の再起動や、OS にサービスを止められたあと)、
/// アプリを開いたら再開する。動いているかの判断はプラグインがする
fn resume_exchange(app: &AppHandle) {
    if !cfg!(target_os = "android") {
        return;
    }
    let enabled = app
        .state::<AppState>()
        .with_engine(|engine| engine.enabled().map_err(backend::storage_error));
    if enabled == Ok(true) {
        // 失敗しても画面には get_status が理由を出すので、ここでは何もしない
        let _ = platform::exchange(app, "resumeExchange");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "android")]
    let builder = builder.plugin(platform::plugin());
    builder
        .setup(|app| {
            app.manage(AppState(Mutex::new(platform::open_engine(app.handle()))));
            // プラグインの応答を待つので、画面の起動は止めない
            let handle = app.handle().clone();
            tauri::async_runtime::spawn_blocking(move || resume_exchange(&handle));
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
