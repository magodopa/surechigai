package dev.surechigai.ble

import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.security.KeyStore
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test

class SecretKeyStoreTest {
    private val alias = "surechigai-test-key"
    private val key = ByteArray(32) { it.toByte() }
    private lateinit var dir: File
    private lateinit var store: SecretKeyStore

    @Before
    fun setUp() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        dir = File(context.cacheDir, "key-test").apply { deleteRecursively(); mkdirs() }
        store = SecretKeyStore(dir, { key }, alias)
    }

    @After
    fun tearDown() {
        dir.deleteRecursively()
        KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(alias)
    }

    private val keyFile get() = File(dir, "secret.key.enc")

    @Test
    fun createdKeyIsReadNextTime() {
        assertArrayEquals(key, store.loadOrCreate())
        assertTrue(keyFile.exists())
        assertArrayEquals(key, SecretKeyStore(dir, { error("作り直さない") }, alias).loadOrCreate())
    }

    @Test
    fun brokenFileIsUnreadableAndNotRecreated() {
        keyFile.writeBytes(byteArrayOf(1, 2, 3))
        try {
            store.loadOrCreate()
            fail("読めないはず")
        } catch (e: KeyUnreadableException) {
        }
        assertArrayEquals(byteArrayOf(1, 2, 3), keyFile.readBytes())
    }

    @Test
    fun regenerateKeepsTheOldFile() {
        keyFile.writeBytes(byteArrayOf(1, 2, 3))
        assertArrayEquals(key, store.regenerate())
        val backups = dir.listFiles { f -> f.name.startsWith("secret.key.enc.old-") }!!
        assertEquals(1, backups.size)
        assertArrayEquals(byteArrayOf(1, 2, 3), backups[0].readBytes())
        assertArrayEquals(key, store.loadOrCreate())
    }

    @Test
    fun readableKeyIsNotRegenerated() {
        store.loadOrCreate()
        try {
            store.regenerate()
            fail("読めている鍵は作り直さない")
        } catch (e: IllegalStateException) {
        }
        assertArrayEquals(key, store.loadOrCreate())
    }
}
