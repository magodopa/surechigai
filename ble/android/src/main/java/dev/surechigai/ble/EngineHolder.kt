package dev.surechigai.ble

import android.content.Context
import java.io.File
import uniffi.surechigai_core.Engine
import uniffi.surechigai_core.generateSecretKey
import uniffi.surechigai_core.shareEngine

/** プロセスで1つの Engine を開き、Rust 側(画面)と共有する */
object EngineHolder {
    private var engine: Engine? = null

    /** 開いてあれば同じものを返す。鍵が読めなければ [KeyUnreadableException] */
    @Synchronized
    fun open(context: Context): Engine = engine ?: start(context) { it.loadOrCreate() }

    /** 読めない鍵を作り直して開く。鍵が読めているときは失敗する */
    @Synchronized
    fun regenerateKey(context: Context): Engine = start(context) { it.regenerate() }

    private fun start(context: Context, getKey: (SecretKeyStore) -> ByteArray): Engine {
        val app = context.applicationContext
        // バックアップに入らない場所に鍵を置く
        val key = getKey(SecretKeyStore(app.noBackupFilesDir, ::generateSecretKey))
        val opened = Engine(key, File(app.filesDir, "surechigai.db").path)
        shareEngine(opened)
        engine = opened
        return opened
    }
}
