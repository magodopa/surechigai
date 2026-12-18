package dev.surechigai.ble

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.os.IBinder
import android.util.Log
import uniffi.surechigai_core.Engine

/** 画面を閉じても、すれちがい通信(BLE)を続けるフォアグラウンドサービス */
class SurechigaiService : Service() {
    private var radio: BleRadio? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // 通知の「停止」。フォアグラウンドにする必要はない
        if (intent?.action == ACTION_STOP) {
            // 保存に失敗しても止める。ONのままなら次にアプリを開いたときに再開される
            runCatching { EngineHolder.open(this).setEnabled(false) }
            return giveUp()
        }
        // startForegroundService で始めたら、続けないときも先に startForeground を呼ばないと OS に落とされる
        try {
            startForeground(NOTIFICATION_ID, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } catch (e: RuntimeException) {
            // Android 14 以上で権限がないとき(SecurityException)、
            // Android 12 以上で背面から始められないとき(ForegroundServiceStartNotAllowedException)
            Log.e(TAG, "startForeground できなかったので止めます", e)
            return giveUp()
        }
        // Engine を開けない(署名鍵が読めないなど)、設定を読めない(EngineException)ときも、落ちずに止まる
        try {
            val engine = EngineHolder.open(this)
            // OS が再開したとき(intent が null)は、権限があって設定がONのときだけ続ける
            if (intent == null && !(hasBlePermissions(this) && engine.enabled())) return giveUp()
            if (radio == null) startRadio(engine)
        } catch (e: Exception) {
            Log.e(TAG, "Engine を開けない・読めないので止めます", e)
            return giveUp()
        }
        running = true
        return START_STICKY
    }

    override fun onDestroy() {
        radio?.stop()
        radio = null
        running = false
        problem = null
    }

    private fun startRadio(engine: Engine) {
        radio = BleRadio(this, engine) { problem = it }.also { it.start() }
    }

    private fun giveUp(): Int {
        stopSelf()
        return START_NOT_STICKY
    }

    private fun notification(): Notification {
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CHANNEL_ID, "すれちがい通信", NotificationManager.IMPORTANCE_LOW))
        val stop = PendingIntent.getService(
            this, 0, Intent(this, SurechigaiService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE,
        )
        val builder = Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_exchange)
            .setContentTitle("すれちがい通信をしています")
            .setOngoing(true)
            .addAction(Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_exchange), "停止", stop).build())
        // アプリの起動 Intent は app 側が持っているので、パッケージ名から引く
        packageManager.getLaunchIntentForPackage(packageName)?.let {
            builder.setContentIntent(PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE))
        }
        return builder.build()
    }

    companion object {
        private const val TAG = "SurechigaiService"
        private const val CHANNEL_ID = "exchange"
        private const val NOTIFICATION_ID = 1
        private const val ACTION_STOP = "dev.surechigai.ble.STOP"

        /** 画面が読む今の状態。始めた直後に「止まっている」と見えないよう、start で先に true にする */
        @Volatile
        var running = false
            private set

        /** 動いているときの BLE の問題。なければ null */
        @Volatile
        var problem: BleProblem? = null
            private set

        fun hasBlePermissions(context: Context): Boolean = listOf(
            Manifest.permission.BLUETOOTH_SCAN,
            Manifest.permission.BLUETOOTH_ADVERTISE,
            Manifest.permission.BLUETOOTH_CONNECT,
        ).all { context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }

        fun start(context: Context) {
            running = true
            problem = null
            try {
                context.startForegroundService(Intent(context, SurechigaiService::class.java))
            } catch (e: RuntimeException) {
                // 背面から始められなかった。画面には「止まっている」と出る
                running = false
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, SurechigaiService::class.java))
        }
    }
}
