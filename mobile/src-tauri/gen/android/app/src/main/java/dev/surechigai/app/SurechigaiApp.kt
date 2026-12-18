package dev.surechigai.app

import android.app.Application

/** プロセスが起きるたびに(画面なしのサービス再開でも)最初に呼ばれる */
class SurechigaiApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // UniFFI の生成コードに、既定の libsurechigai_core.so ではなくアプリの .so を読ませる
        System.setProperty("uniffi.component.surechigai_core.libraryOverride", "mobile_lib")
        System.loadLibrary("mobile_lib")
    }
}
