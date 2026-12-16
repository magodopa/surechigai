package dev.surechigai.spike

/** UniFFI の生成コードに、既定の libsurechigai_core.so ではなくアプリの .so を読ませる */
object NativeLib {
    @Synchronized
    fun ensureLoaded() {
        System.setProperty("uniffi.component.surechigai_core.libraryOverride", "spike_lib")
        System.loadLibrary("spike_lib")
    }
}
