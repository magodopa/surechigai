package dev.surechigai.app

import android.app.Activity
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import dev.surechigai.ble.EngineHolder
import dev.surechigai.ble.KeyUnreadableException

/** 画面(Rust)から、署名鍵の保管と Engine を開く処理を呼ぶ。成功なら空、失敗なら { message, keyUnreadable } を返す */
@TauriPlugin
class SurechigaiPlugin(private val activity: Activity) : Plugin(activity) {

    @Command
    fun openEngine(invoke: Invoke) {
        invoke.resolve(reply("保存先を開けませんでした") { EngineHolder.open(activity) })
    }

    @Command
    fun regenerateKey(invoke: Invoke) {
        invoke.resolve(reply("署名鍵を作り直せませんでした") { EngineHolder.regenerateKey(activity) })
    }

    private fun reply(failure: String, action: () -> Unit): JSObject = try {
        action()
        JSObject()
    } catch (e: KeyUnreadableException) {
        failed("署名鍵を読めませんでした: ${e.cause?.message}", keyUnreadable = true)
    } catch (e: Exception) {
        failed("$failure: ${e.message}", keyUnreadable = false)
    }

    private fun failed(message: String, keyUnreadable: Boolean) = JSObject().apply {
        put("message", message)
        put("keyUnreadable", keyUnreadable)
    }
}
