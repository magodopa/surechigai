use serde_json::{Value, json};
use tauri::plugin::Builder;
use tauri::{AppHandle, Wry};

// 単一ライブラリで UniFFI のシンボルも公開し、Kotlin の Engine がこの .so を使えるようにする
surechigai_core::uniffi_reexport_scaffolding!();

#[cfg(target_os = "android")]
struct SpikePlugin(tauri::plugin::PluginHandle<Wry>);

// ponytail: iOS 側は担当者が register_ios_plugin と、ここの cfg に ios を足す

/// Android のプラグインへ中継する。Android 以外ではエラーを返す(cargo check 用の形)
fn call(app: &AppHandle, command: &str, payload: Value) -> Result<Value, String> {
    #[cfg(target_os = "android")]
    {
        use tauri::Manager;
        app.state::<SpikePlugin>()
            .0
            .run_mobile_plugin(command, payload)
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, command, payload);
        Err("Android 専用".to_string())
    }
}

// async にして、権限ダイアログの応答待ちでメインループを塞がない
#[tauri::command]
async fn spike_start(
    app: AppHandle,
    trials: u32,
    gap_secs: u32,
    bit: Option<u32>,
    no_adv: bool,
) -> Result<Value, String> {
    if trials > 1000 {
        return Err("試行回数は 0〜1000".into());
    }
    if gap_secs > 3600 {
        return Err("gap秒は 0〜3600".into());
    }
    // 目印は 0x01 に続く 16 バイト = 128 ビット
    if bit.is_some_and(|b| b > 127) {
        return Err("ビット番号は 0〜127".into());
    }
    call(
        &app,
        "start",
        json!({ "trials": trials, "gapSecs": gap_secs, "bit": bit, "noAdv": no_adv }),
    )
}

#[tauri::command]
async fn spike_stop(app: AppHandle) -> Result<Value, String> {
    call(&app, "stop", json!({}))
}

#[tauri::command]
async fn spike_status(app: AppHandle) -> Result<Value, String> {
    call(&app, "status", json!({}))
}

#[tauri::command]
async fn spike_set_reject(app: AppHandle, on: bool) -> Result<Value, String> {
    call(&app, "setReject", json!({ "on": on }))
}

#[tauri::command]
async fn spike_log_text(app: AppHandle) -> Result<Value, String> {
    call(&app, "logText", json!({}))
}

#[tauri::command]
async fn spike_clear_log(app: AppHandle) -> Result<Value, String> {
    call(&app, "clearLog", json!({}))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            Builder::<Wry, ()>::new("spike")
                .setup(|app, api| {
                    #[cfg(target_os = "android")]
                    {
                        use tauri::Manager;
                        let handle =
                            api.register_android_plugin("dev.surechigai.spike", "SpikePlugin")?;
                        app.manage(SpikePlugin(handle));
                    }
                    #[cfg(not(target_os = "android"))]
                    let _ = (app, api);
                    Ok(())
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            spike_start,
            spike_stop,
            spike_status,
            spike_set_reject,
            spike_log_text,
            spike_clear_log
        ])
        .build(tauri::generate_context!())
        .expect("tauri build failed")
        .run(|app, event| match event {
            // 最後の画面が消えてもプロセスを終了させない(終了すると常駐サービスも巻き添えになる)
            tauri::RunEvent::ExitRequested { api, code: None, .. } => api.prevent_exit(),
            // プロセスが生きたまま開き直されたら、新しい Activity に画面を作り直す
            #[cfg(target_os = "android")]
            tauri::RunEvent::ActivityRequested { activity_id, .. } => {
                let window = tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::default())
                    .activity_id(activity_id)
                    .build();
                if let Err(e) = window {
                    println!("SURE_SPIKE window recreate failed: {e}");
                }
            }
            _ => {
                let _ = app;
            }
        });
}
