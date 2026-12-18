package dev.surechigai.ble

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothProfile
import android.bluetooth.BluetoothStatusCodes
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.ParcelUuid
import android.os.SystemClock
import android.util.Log
import uniffi.surechigai_core.BleEvent

/**
 * スキャンと GATT クライアント(central 役)。状態は handler のスレッドだけが触る。
 * BLE のコールバックは Binder スレッドで来るので、すべて handler に post し、
 * 閉じた後に遅れて届いたものは [links] や [scanCallback] との照合で捨てる
 */
// 権限は呼び出し側のサービスが確認済みで、この中では確かめない
@SuppressLint("MissingPermission")
internal class BleCentral(
    private val context: Context,
    private val adapter: BluetoothAdapter,
    private val handler: Handler,
    private val send: (BleEvent) -> Unit,
    /** スキャンの問題。null は解消した */
    private val onProblem: (BleProblem?) -> Unit,
) {
    private class Link(val device: BluetoothDevice) {
        var gatt: BluetoothGatt? = null
        var connected = false
        var mtu = DEFAULT_MTU
        var card: BluetoothGattCharacteristic? = null
    }

    /** 見つけた相手。`Connect` の宛先を引くために残す */
    private val devices = HashMap<String, BluetoothDevice>()
    private val links = HashMap<String, Link>()
    private var scanCallback: ScanCallback? = null
    private var lastScanStartMs = -SCAN_MIN_INTERVAL_MS
    private val scanToken = Any()

    fun start() = startScan()

    /** core には何も伝えずに、スキャンと接続をすべて捨てる */
    fun stop() {
        handler.removeCallbacksAndMessages(scanToken)
        stopScan()
        links.values.forEach { link ->
            handler.removeCallbacksAndMessages(link)
            link.gatt?.close()
        }
        links.clear()
        devices.clear()
    }

    // ---------------------------------------------------------------- スキャン

    private fun startScan() {
        val wait = lastScanStartMs + SCAN_MIN_INTERVAL_MS - SystemClock.elapsedRealtime()
        if (wait > 0) {
            handler.postDelayed({ startScan() }, scanToken, wait)
            return
        }
        val scanner = adapter.bluetoothLeScanner
        if (scanner == null) {
            failed()
            return
        }
        val callback = Scan()
        // 失敗した試みも OS の回数の制限に数えられるので、投げられても記録する
        lastScanStartMs = SystemClock.elapsedRealtime()
        try {
            scanner.startScan(
                listOf(ScanFilter.Builder().setServiceUuid(ParcelUuid(SERVICE_UUID)).build()),
                ScanSettings.Builder().setScanMode(SCAN_MODE).build(),
                callback,
            )
        } catch (e: IllegalStateException) {
            // Bluetooth が切れる瞬間に投げられる。切れたことは状態の通知で届くので、ここでは失敗として扱う
            Log.w(TAG, "スキャンを始められなかった", e)
            failed()
            return
        }
        scanCallback = callback
        onProblem(null)
        handler.postDelayed({ restartScan() }, scanToken, SCAN_RESTART_MS)
    }

    private fun stopScan() {
        val callback = scanCallback ?: return
        scanCallback = null
        try {
            adapter.bluetoothLeScanner?.stopScan(callback)
        } catch (e: IllegalStateException) {
            // Bluetooth が切れる瞬間に投げられる。OS がスキャンを止めるので無視する
            Log.w(TAG, "スキャンを止められなかった", e)
        }
    }

    /** 20分待たず、一定時間後にやり直す。やり直しの間隔は startScan が OS の制限に収める */
    private fun failed() {
        handler.removeCallbacksAndMessages(scanToken)
        onProblem(BleProblem.SCAN_FAILED)
        handler.postDelayed({ startScan() }, scanToken, RETRY_MS)
    }

    private fun restartScan() {
        stopScan()
        // 接続中や再試行待ちの相手以外は、次の発見で引き直せるので捨てる
        devices.keys.retainAll(links.keys)
        startScan()
    }

    private inner class Scan : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            val device = result.device
            handler.post { if (scanCallback === this) found(device) }
        }

        override fun onScanFailed(errorCode: Int) {
            Log.e(TAG, "スキャンを始められなかった: code=$errorCode")
            handler.post {
                if (scanCallback !== this) return@post
                stopScan()
                failed()
            }
        }
    }

    private fun found(device: BluetoothDevice) {
        val peer = CENTRAL_PEER_PREFIX + device.address
        // 接続の途中の相手は、見つけ直しても core は何もしない
        if (links.containsKey(peer)) return
        devices[peer] = device
        send(BleEvent.Discovered(peer))
    }

    // ---------------------------------------------------------------- core の指示

    /** delay_secs は OS に預けられないので、自分で待ってから接続する */
    fun connect(peer: String, delaySecs: UInt) {
        if (links.containsKey(peer)) return
        val device = devices[peer]
        if (device == null) {
            send(BleEvent.ConnectFailed(peer))
            return
        }
        val link = Link(device)
        links[peer] = link
        handler.postDelayed({ open(peer, link) }, link, delaySecs.toLong() * 1000)
    }

    fun write(peer: String, chunk: ByteArray) {
        val link = links[peer]
        val gatt = link?.gatt
        val card = link?.card
        if (gatt == null || card == null || !writeCharacteristic(gatt, card, chunk)) {
            send(BleEvent.WriteFailed(peer))
        }
    }

    /** 相手が接続待ちや未接続でも、core の状態が残らないよう必ず Disconnected を返す */
    fun disconnect(peer: String) {
        val link = links[peer]
        if (link == null || !link.connected) {
            end(peer, BleEvent.Disconnected(peer))
        } else {
            requestDisconnect(peer, link)
        }
    }

    // ---------------------------------------------------------------- 接続

    private fun open(peer: String, link: Link) {
        val callback = LinkCallback(peer, link)
        link.gatt = link.device.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE)
        if (link.gatt == null) {
            end(peer)
            return
        }
        // 接続できないまま OS から何の返事もなく固まることがある
        handler.postDelayed({ if (!link.connected) end(peer) }, link, CONNECT_GIVE_UP_MS)
    }

    private fun stateChanged(peer: String, link: Link, gatt: BluetoothGatt, status: Int, newState: Int) {
        when {
            newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS -> {
                link.connected = true
                send(BleEvent.Connected(peer))
                if (!gatt.requestMtu(REQUESTED_MTU)) fail(peer, link, "requestMtu")
            }
            newState == BluetoothProfile.STATE_DISCONNECTED -> end(peer)
            // 接続の途中の失敗など
            status != BluetoothGatt.GATT_SUCCESS -> end(peer)
        }
    }

    private fun mtuChanged(peer: String, link: Link, gatt: BluetoothGatt, mtu: Int, status: Int) {
        link.mtu = mtu
        if (status != BluetoothGatt.GATT_SUCCESS || !gatt.discoverServices()) fail(peer, link, "mtu/discover")
    }

    private fun servicesDiscovered(peer: String, link: Link, gatt: BluetoothGatt, status: Int) {
        val card = gatt.getService(SERVICE_UUID)?.getCharacteristic(CARD_UUID)
        if (status != BluetoothGatt.GATT_SUCCESS || card == null) {
            fail(peer, link, "service")
            return
        }
        link.card = card
        val cccd = card.getDescriptor(CCCD_UUID)
        val subscribing = gatt.setCharacteristicNotification(card, true) &&
            cccd != null && writeDescriptor(gatt, cccd, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)
        if (!subscribing) fail(peer, link, "subscribe")
    }

    private fun descriptorWritten(peer: String, link: Link, status: Int) {
        if (status == BluetoothGatt.GATT_SUCCESS) {
            send(BleEvent.Ready(peer, (link.mtu - ATT_HEADER_LEN).toUInt()))
        } else {
            fail(peer, link, "cccd")
        }
    }

    /** 途中で失敗した接続は切り、core には切断として失敗を伝える */
    private fun fail(peer: String, link: Link, step: String) {
        Log.w(TAG, "接続の手順に失敗したので切る: $step ${peer.masked()}")
        requestDisconnect(peer, link)
    }

    /** 切断を頼み、通知を待って閉じる。通知が来なくても一定時間で閉じる */
    private fun requestDisconnect(peer: String, link: Link) {
        link.gatt?.disconnect()
        handler.postDelayed({ end(peer) }, link, DISCONNECT_GIVE_UP_MS)
    }

    /** 接続できていたかで、core に伝える出来事を選んで閉じる */
    private fun end(peer: String) {
        val link = links[peer] ?: return
        end(peer, if (link.connected) BleEvent.Disconnected(peer) else BleEvent.ConnectFailed(peer))
    }

    /** 閉じて、core に event を1回だけ伝える。すでに閉じた相手でも、core の状態を残さないため伝える */
    private fun end(peer: String, event: BleEvent) {
        links.remove(peer)?.let { link ->
            handler.removeCallbacksAndMessages(link)
            link.gatt?.close()
        }
        send(event)
    }

    // ---------------------------------------------------------------- API 33 の前後で形が違う操作

    @Suppress("DEPRECATION") // 31/32 には値を渡す形がない
    private fun writeCharacteristic(
        gatt: BluetoothGatt,
        card: BluetoothGattCharacteristic,
        value: ByteArray,
    ): Boolean =
        if (Build.VERSION.SDK_INT >= 33) {
            gatt.writeCharacteristic(card, value, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) ==
                BluetoothStatusCodes.SUCCESS
        } else {
            card.writeType = BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
            card.value = value
            gatt.writeCharacteristic(card)
        }

    @Suppress("DEPRECATION") // 31/32 には値を渡す形がない
    private fun writeDescriptor(gatt: BluetoothGatt, descriptor: BluetoothGattDescriptor, value: ByteArray): Boolean =
        if (Build.VERSION.SDK_INT >= 33) {
            gatt.writeDescriptor(descriptor, value) == BluetoothStatusCodes.SUCCESS
        } else {
            descriptor.value = value
            gatt.writeDescriptor(descriptor)
        }

    /**
     * 1つの接続のコールバック。GATT の操作は、MTU → サービス探索 → 購読 → 書き込みの順に
     * 前の結果を待って1つずつ行うので、同時に2つ走ることはない
     */
    private inner class LinkCallback(private val peer: String, private val link: Link) : BluetoothGattCallback() {
        private fun onHandler(block: () -> Unit) {
            handler.post { if (links[peer] === link) block() }
        }

        override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) =
            onHandler { stateChanged(peer, link, gatt, status, newState) }

        override fun onMtuChanged(gatt: BluetoothGatt, mtu: Int, status: Int) =
            onHandler { mtuChanged(peer, link, gatt, mtu, status) }

        override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) =
            onHandler { servicesDiscovered(peer, link, gatt, status) }

        override fun onDescriptorWrite(gatt: BluetoothGatt, descriptor: BluetoothGattDescriptor, status: Int) =
            onHandler { descriptorWritten(peer, link, status) }

        override fun onCharacteristicWrite(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic, status: Int) =
            onHandler {
                send(if (status == BluetoothGatt.GATT_SUCCESS) BleEvent.WriteDone(peer) else BleEvent.WriteFailed(peer))
            }

        // API 33 以上ではこちらだけが呼ばれ、31/32 では下の旧形式だけが呼ばれるので、二重には届かない
        override fun onCharacteristicChanged(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic, value: ByteArray) {
            val chunk = value.copyOf()
            onHandler { send(BleEvent.ChunkReceived(peer, chunk)) }
        }

        @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
        override fun onCharacteristicChanged(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
            // characteristic.value は次の通知で書き換わるので、post の前に複製する
            val chunk = characteristic.value?.copyOf() ?: return
            onHandler { send(BleEvent.ChunkReceived(peer, chunk)) }
        }
    }
}
