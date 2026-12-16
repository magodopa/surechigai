package dev.surechigai.spike

import android.content.Context
import android.os.Process
import android.os.SystemClock
import android.util.Log
import java.io.File
import java.io.FileWriter
import java.time.Instant
import java.util.concurrent.atomic.AtomicInteger

/** 1行ごとに追記・flush するログ。Activity もサービスも同じファイルに書く(プロセスをまたいで追記される) */
object SpikeLog {
    private const val TAG = "SURE_SPIKE"

    private var file: File? = null

    /** 現プロセスで生きている Activity の数 */
    val activityCount = AtomicInteger(0)

    @Synchronized
    fun init(context: Context) {
        if (file == null) file = File(context.filesDir, "spike.log")
    }

    @Synchronized
    fun log(event: String, serviceId: Int = 0) {
        val line = "${Instant.now()} rt=${SystemClock.elapsedRealtime()} pid=${Process.myPid()} " +
            "svc=$serviceId activity=${activityCount.get() > 0} $event"
        Log.i(TAG, line)
        try {
            FileWriter(file ?: return, true).use { it.write(line + "\n") }
        } catch (e: Exception) {
            Log.e(TAG, "log write failed", e)
        }
    }

    @Synchronized
    fun all(): List<String> = file?.takeIf { it.exists() }?.readLines() ?: emptyList()

    @Synchronized
    fun clear() {
        try {
            file?.writeText("")
        } catch (e: Exception) {
            Log.e(TAG, "log clear failed", e)
        }
    }
}
