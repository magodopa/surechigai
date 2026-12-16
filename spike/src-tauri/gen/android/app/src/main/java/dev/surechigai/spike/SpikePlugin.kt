package dev.surechigai.spike

import android.Manifest
import android.app.Activity
import android.app.ActivityManager
import android.content.Intent
import android.os.Build
import android.os.Process
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class StartArgs {
    var trials: Int = 12
    var gapSecs: Int = 60
    var bit: Int? = null
    var noAdv: Boolean = false
}

@InvokeArg
class RejectArgs {
    var on: Boolean = false
}

@TauriPlugin(
    permissions = [
        Permission(
            strings = [Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT],
            alias = "ble"
        ),
        Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notif"),
    ]
)
class SpikePlugin(private val activity: Activity) : Plugin(activity) {

    @Command
    fun start(invoke: Invoke) {
        val aliases = if (Build.VERSION.SDK_INT >= 33) arrayOf("ble", "notif") else arrayOf("ble")
        requestPermissionForAliases(aliases, invoke, "afterPermissions")
    }

    @PermissionCallback
    fun afterPermissions(invoke: Invoke) {
        // 通知が拒否されても起動する。Bluetooth が拒否されたときだけエラーを返す
        if (getPermissionState("ble")?.toString() != "granted") {
            invoke.reject("Bluetooth permission denied")
            return
        }
        val a = invoke.parseArgs(StartArgs::class.java)
        activity.startForegroundService(
            Intent(activity, KeepAliveService::class.java)
                .setAction(KeepAliveService.ACTION_START)
                .putExtra("trials", a.trials)
                .putExtra("gap", a.gapSecs)
                .putExtra("bit", a.bit ?: -1)
                .putExtra("noAdv", a.noAdv)
        )
        invoke.resolve(status())
    }

    @Command
    fun stop(invoke: Invoke) {
        // 復帰しないよう、先に印を落とす(サービスでも落とす)
        KeepAliveService.setActive(activity, false)
        activity.startService(Intent(activity, KeepAliveService::class.java).setAction(KeepAliveService.ACTION_STOP))
        invoke.resolve(status())
    }

    @Command
    fun setReject(invoke: Invoke) {
        val a = invoke.parseArgs(RejectArgs::class.java)
        KeepAliveService.setReject(activity, a.on)
        SpikeLog.log("REJECT_MODE on=${a.on}")
        invoke.resolve(status())
    }

    @Command
    fun status(invoke: Invoke) = invoke.resolve(status())

    @Command
    fun logText(invoke: Invoke) {
        invoke.resolve(JSObject().apply { put("text", SpikeLog.all().joinToString("\n")) })
    }

    @Command
    fun clearLog(invoke: Invoke) {
        SpikeLog.clear()
        invoke.resolve(status())
    }

    @Suppress("DEPRECATION")
    private fun status(): JSObject {
        val running = (activity.getSystemService(Activity.ACTIVITY_SERVICE) as ActivityManager)
            .getRunningServices(100)
            .any { it.service.className == KeepAliveService::class.java.name }
        return JSObject().apply {
            put("running", running)
            put("phase", KeepAliveService.phase)
            put("summary", KeepAliveService.summary)
            put("reject", KeepAliveService.rejectMode(activity))
            put("pid", Process.myPid())
            put("log", JSArray(SpikeLog.all().takeLast(100).reversed()))
        }
    }
}
