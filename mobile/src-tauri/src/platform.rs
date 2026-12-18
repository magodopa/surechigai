//! Engine の開き方。署名鍵の保管場所が OS ごとに違う

use std::sync::Arc;

use surechigai_core::engine::Engine;
use tauri::AppHandle;

use crate::backend::StartupError;

/// 署名鍵をファイルに置くのはパソコンだけ(開発用)
#[cfg(desktop)]
fn data_dir(app: &AppHandle) -> Result<std::path::PathBuf, StartupError> {
    use tauri::Manager;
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

#[cfg(desktop)]
pub fn open_engine(app: &AppHandle) -> Result<Arc<Engine>, StartupError> {
    crate::backend::open_engine(&data_dir(app)?).map(Arc::new)
}

#[cfg(desktop)]
pub fn regenerate_key(app: &AppHandle) -> Result<Arc<Engine>, StartupError> {
    crate::backend::regenerate_key(&data_dir(app)?).map(Arc::new)
}

/// Android は Keystore で守る鍵を Kotlin 側(ble/android)が扱い、開いた Engine は core の共有場所に置く
#[cfg(target_os = "android")]
pub mod android {
    use serde::Deserialize;
    use surechigai_core::shared::shared_engine;
    use tauri::plugin::{Builder, PluginHandle, TauriPlugin};
    use tauri::{AppHandle, Manager, Wry};

    use super::*;

    /// Kotlin の SurechigaiPlugin を呼ぶハンドル。ほかのコマンドからも `app.state::<Plugin>()` で使える
    pub struct Plugin(pub PluginHandle<Wry>);

    /// Kotlin の SurechigaiPlugin の返事。成功なら message がない
    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Reply {
        message: Option<String>,
        #[serde(default)]
        key_unreadable: bool,
    }

    pub fn plugin() -> TauriPlugin<Wry> {
        Builder::<Wry, ()>::new("surechigai")
            .setup(|app, api| {
                let handle =
                    api.register_android_plugin("dev.surechigai.app", "SurechigaiPlugin")?;
                app.manage(Plugin(handle));
                Ok(())
            })
            .build()
    }

    /// SurechigaiPlugin の startExchange などの返事。動いていない理由のコードで、問題がなければ null
    /// (null は JSON のキーごと消えるので、なくても None にする)
    #[derive(Deserialize)]
    struct Exchange {
        problem: Option<String>,
    }

    /// startExchange / stopExchange / exchangeStatus / resumeExchange を呼び、問題のコードを返す。
    /// startExchange は権限のダイアログの応答を待つ
    pub fn exchange(app: &AppHandle, command: &str) -> Result<Option<String>, String> {
        app.state::<Plugin>()
            .0
            .run_mobile_plugin::<Exchange>(command, serde_json::json!({}))
            .map(|e| e.problem)
            .map_err(|e| e.to_string())
    }

    pub fn call(app: &AppHandle, command: &str) -> Result<Arc<Engine>, StartupError> {
        let reply: Reply = app
            .state::<Plugin>()
            .0
            .run_mobile_plugin(command, serde_json::json!({}))
            .map_err(|e| {
                StartupError::new(format!("署名鍵の保管場所を呼び出せませんでした: {e}"))
            })?;
        if let Some(message) = reply.message {
            return Err(StartupError {
                message,
                key_unreadable: reply.key_unreadable,
            });
        }
        shared_engine()
            .ok_or_else(|| StartupError::new("開いた Engine が共有されていません".into()))
    }
}

#[cfg(target_os = "android")]
pub use android::{exchange, plugin};

/// 交換サービスは Android だけ
#[cfg(not(target_os = "android"))]
pub fn exchange(_app: &AppHandle, _command: &str) -> Result<Option<String>, String> {
    Err("Android 専用".into())
}

#[cfg(target_os = "android")]
pub fn open_engine(app: &AppHandle) -> Result<Arc<Engine>, StartupError> {
    android::call(app, "openEngine")
}

#[cfg(target_os = "android")]
pub fn regenerate_key(app: &AppHandle) -> Result<Arc<Engine>, StartupError> {
    android::call(app, "regenerateKey")
}

/// iOS の鍵の保管場所は #8 で作る
#[cfg(all(mobile, not(target_os = "android")))]
pub fn open_engine(_app: &AppHandle) -> Result<Arc<Engine>, StartupError> {
    Err(not_ready())
}

#[cfg(all(mobile, not(target_os = "android")))]
pub fn regenerate_key(_app: &AppHandle) -> Result<Arc<Engine>, StartupError> {
    Err(not_ready())
}

#[cfg(all(mobile, not(target_os = "android")))]
fn not_ready() -> StartupError {
    StartupError::new("この端末ではまだ使えません(署名鍵の保管場所を準備中です)".into())
}
