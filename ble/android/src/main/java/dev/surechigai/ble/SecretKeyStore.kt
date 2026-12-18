package dev.surechigai.ble

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.io.IOException
import java.nio.file.Files
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** 署名鍵のファイルはあるのに、読めない・復号できない。ファイルがないときは、これではなく作る */
class KeyUnreadableException(cause: Throwable) : Exception(cause)

private const val KEYSTORE = "AndroidKeyStore"
private const val TRANSFORMATION = "AES/GCM/NoPadding"
private const val IV_SIZE = 12
private const val TAG_BITS = 128

/** 署名鍵を Android Keystore の AES/GCM 鍵で暗号化して、[dir] に保存する */
class SecretKeyStore(
    dir: File,
    private val generateKey: () -> ByteArray,
    private val keystoreAlias: String = "surechigai-secret-key",
) {
    private val file = AtomicFile(File(dir, "secret.key.enc"))

    /** ファイルがなければ作る。あるのに読めなければ [KeyUnreadableException] を投げ、作り直さない */
    fun loadOrCreate(): ByteArray {
        if (!file.baseFile.exists()) return create()
        return try {
            read()
        } catch (e: Exception) {
            throw KeyUnreadableException(e)
        }
    }

    /**
     * 読めない鍵を新しいものに替える。一時的に読めないだけかもしれないので、古いファイルは消さず退避する。
     * 読めている鍵は消さない
     */
    fun regenerate(): ByteArray {
        if (file.baseFile.exists()) {
            check(runCatching { read() }.isFailure) { "署名鍵は読めているので、作り直しません" }
            // 前に退避したファイルを上書きしないよう、すでにあれば失敗する移動を使う
            val backup = File("${file.baseFile.path}.old-${System.currentTimeMillis()}")
            Files.move(file.baseFile.toPath(), backup.toPath())
        }
        return create()
    }

    private fun create(): ByteArray {
        val key = generateKey()
        val cipher = Cipher.getInstance(TRANSFORMATION).apply { init(Cipher.ENCRYPT_MODE, encryptionKey()) }
        val out = file.startWrite()
        try {
            out.write(cipher.iv + cipher.doFinal(key))
            file.finishWrite(out)
        } catch (e: IOException) {
            file.failWrite(out)
            throw e
        }
        return key
    }

    private fun read(): ByteArray {
        val bytes = file.readFully()
        val aesKey = keyStore().getKey(keystoreAlias, null) as? SecretKey ?: error("Keystore に鍵がありません")
        val cipher = Cipher.getInstance(TRANSFORMATION)
            .apply { init(Cipher.DECRYPT_MODE, aesKey, GCMParameterSpec(TAG_BITS, bytes, 0, IV_SIZE)) }
        return cipher.doFinal(bytes, IV_SIZE, bytes.size - IV_SIZE)
    }

    private fun encryptionKey(): SecretKey {
        (keyStore().getKey(keystoreAlias, null) as? SecretKey)?.let { return it }
        val spec = KeyGenParameterSpec.Builder(
            keystoreAlias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
            .apply { init(spec) }
            .generateKey()
    }

    private fun keyStore() = KeyStore.getInstance(KEYSTORE).apply { load(null) }
}
