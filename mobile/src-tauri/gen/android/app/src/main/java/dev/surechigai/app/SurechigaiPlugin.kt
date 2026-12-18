package dev.surechigai.app

import android.Manifest
import android.app.Activity
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import dev.surechigai.ble.EngineHolder
import dev.surechigai.ble.KeyUnreadableException
import dev.surechigai.ble.SurechigaiService

/**
 * 画面(Rust)から、署名鍵の保管・Engine を開く処理と、すれちがい通信のサービスを呼ぶ。
 * 鍵の処理は、成功なら空、失敗なら { message, keyUnreadable } を返す。
 * 通信の処理は { running, problem } を返す。problem がなければキーごと消える
 */
@TauriPlugin(
    permissions = [
        Permission(
            strings = [Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT],
            alias = "ble",
        ),
        Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notification"),
    ],
)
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

    /** 権限を求め、BLE が許可されたらサービスを始める。通知だけの拒否なら続ける */
    @Command
    fun startExchange(invoke: Invoke) {
        val aliases = if (Build.VERSION.SDK_INT >= 33) arrayOf("ble", "notification") else arrayOf("ble")
        requestPermissionForAliases(aliases, invoke, "afterExchangePermissions")
    }

    @PermissionCallback
    fun afterExchangePermissions(invoke: Invoke) {
        if (SurechigaiService.hasBlePermissions(activity)) SurechigaiService.start(activity)
        invoke.resolve(exchangeState())
    }

    @Command
    fun stopExchange(invoke: Invoke) {
        SurechigaiService.stop(activity)
        invoke.resolve(exchangeState())
    }

    @Command
    fun exchangeStatus(invoke: Invoke) = invoke.resolve(exchangeState())

    /** 保存された設定がONなのに動いていないとき、アプリを開いたら再開する(権限は求めない) */
    @Command
    fun resumeExchange(invoke: Invoke) {
        if (!SurechigaiService.running && SurechigaiService.hasBlePermissions(activity)) {
            SurechigaiService.start(activity)
        }
        invoke.resolve(exchangeState())
    }

    private fun exchangeState() = JSObject().apply {
        put("running", SurechigaiService.running)
        put(
            "problem",
            when {
                !SurechigaiService.hasBlePermissions(activity) -> "PERMISSION_DENIED"
                !SurechigaiService.running -> "NOT_RUNNING"
                else -> SurechigaiService.problem?.name
            },
        )
    }
}
