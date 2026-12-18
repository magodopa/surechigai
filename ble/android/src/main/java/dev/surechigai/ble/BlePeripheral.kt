package dev.surechigai.ble

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.BluetoothStatusCodes
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.ParcelUuid
import android.util.Log
import uniffi.surechigai_core.BleEvent

/**
 * 広告と GATT サーバー(peripheral 役)。状態は handler のスレッドだけが触る。
 * BLE のコールバックは Binder スレッドで来るので、すべて handler に post し、
 * 閉じた後に遅れて届いたものは [serverCallback] や [advertiseCallback] との照合で捨てる
 */
// 権限は呼び出し側のサービスが確認済みで、この中では確かめない
@SuppressLint("MissingPermission")
internal class BlePeripheral(
    private val context: Context,
    private val manager: BluetoothManager,
    private val handler: Handler,
    private val send: (BleEvent) -> Unit,
    /** 広告の問題。null は解消した */
    private val onProblem: (BleProblem?) -> Unit,
) {
    private var server: BluetoothGattServer? = null
    private var serverCallback: ServerCallback? = null
    private var advertiseCallback: AdvertiseCallback? = null

    /** サーバーを開き直すたびに作り直す(1つのサービスにしか属せないため) */
    private var card = newCard()

    /** 相手のアドレスごとの MTU。`onMtuChanged` が来ていなければ [DEFAULT_MTU] とみなす */
    private val mtus = HashMap<String, Int>()

    /** Notify を購読している相手(peer から引く) */
    private val subscribers = HashMap<String, BluetoothDevice>()

    /** サービスの登録が済んでいるか。済んでいなければ、サーバーを開くところからやり直す */
    private var serviceAdded = false
    private val retryToken = Any()

    /** GATT サーバーを開く。広告はサービスの登録が終わってから始める */
    fun start() {
        val callback = ServerCallback()
        val server = manager.openGattServer(context, callback)
        if (server == null) {
            failed(BleProblem.ADVERTISE_FAILED)
            return
        }
        this.server = server
        serverCallback = callback
        card = newCard()
        val service = BluetoothGattService(SERVICE_UUID, BluetoothGattService.SERVICE_TYPE_PRIMARY)
        service.addCharacteristic(card)
        if (!server.addService(service)) failed(BleProblem.ADVERTISE_FAILED)
    }

    /** core には何も伝えずに、広告とサーバーと購読をすべて捨てる。予定済みのやり直しも取り消す */
    fun stop() {
        handler.removeCallbacksAndMessages(retryToken)
        stopAdvertising()
        server?.close()
        server = null
        serverCallback = null
        serviceAdded = false
        mtus.clear()
        subscribers.clear()
    }

    /** 非対応でなければ一時的な失敗かもしれないので、一定時間後にやり直す。サーバーは二重に開かない */
    private fun failed(problem: BleProblem) {
        onProblem(problem)
        if (problem == BleProblem.ADVERTISE_UNSUPPORTED) return
        handler.postDelayed({ retry() }, retryToken, RETRY_MS)
    }

    private fun retry() {
        if (serviceAdded) {
            startAdvertising()
        } else {
            // 登録の途中で失敗したサーバーは、閉じてから開き直す
            stop()
            start()
        }
    }

    /** 1つ送ったら `onNotificationSent` を待つ(core が NotifySent のたびに次を返す) */
    fun notify(peer: String, chunk: ByteArray) {
        val device = subscribers[peer] ?: return
        if (!notifyCharacteristicChanged(device, chunk)) {
            // 送れないと NotifySent が来ず交換が止まるので、切って core に失敗を伝える
            Log.w(TAG, "Notify を送れないので切る: ${peer.masked()}")
            server?.cancelConnection(device)
        }
    }

    // ---------------------------------------------------------------- 広告

    private fun startAdvertising() {
        stopAdvertising()
        val advertiser = manager.adapter.bluetoothLeAdvertiser
        if (advertiser == null) {
            onProblem(BleProblem.ADVERTISE_UNSUPPORTED)
            return
        }
        val callback = Advertise()
        advertiseCallback = callback
        try {
            advertiser.startAdvertising(
                AdvertiseSettings.Builder().setAdvertiseMode(ADVERTISE_MODE).setConnectable(true).setTimeout(0).build(),
                // 背面の iPhone はスキャン応答を読まないので、UUID は広告本体に入れる
                AdvertiseData.Builder().setIncludeDeviceName(false).addServiceUuid(ParcelUuid(SERVICE_UUID)).build(),
                callback,
            )
        } catch (e: IllegalStateException) {
            // Bluetooth が切れる瞬間に投げられる。切れたことは状態の通知で届くので、ここでは失敗として扱う
            Log.w(TAG, "広告を始められなかった", e)
            failed(BleProblem.ADVERTISE_FAILED)
        }
    }

    private fun stopAdvertising() {
        val callback = advertiseCallback ?: return
        advertiseCallback = null
        manager.adapter.bluetoothLeAdvertiser?.stopAdvertising(callback)
    }

    private inner class Advertise : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings) {
            handler.post { if (advertiseCallback === this) onProblem(null) }
        }

        override fun onStartFailure(errorCode: Int) {
            Log.e(TAG, "広告を始められなかった: code=$errorCode")
            val problem = if (errorCode == ADVERTISE_FAILED_FEATURE_UNSUPPORTED) {
                BleProblem.ADVERTISE_UNSUPPORTED
            } else {
                BleProblem.ADVERTISE_FAILED
            }
            handler.post { if (advertiseCallback === this) failed(problem) }
        }
    }

    // ---------------------------------------------------------------- GATT サーバー

    private inner class ServerCallback : BluetoothGattServerCallback() {
        private fun onHandler(block: () -> Unit) {
            handler.post { if (serverCallback === this) block() }
        }

        override fun onServiceAdded(status: Int, service: BluetoothGattService) = onHandler {
            if (status == BluetoothGatt.GATT_SUCCESS) {
                serviceAdded = true
                startAdvertising()
            } else {
                failed(BleProblem.ADVERTISE_FAILED)
            }
        }

        override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) = onHandler {
            if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                mtus.remove(device.address)
                unsubscribed(device)
            }
        }

        override fun onMtuChanged(device: BluetoothDevice, mtu: Int) = onHandler { mtus[device.address] = mtu }

        override fun onDescriptorReadRequest(
            device: BluetoothDevice,
            requestId: Int,
            offset: Int,
            descriptor: BluetoothGattDescriptor,
        ) = onHandler {
            val subscribed = subscribers.containsKey(peerOf(device))
            val value = if (subscribed) {
                BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
            } else {
                BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE
            }
            if (offset > value.size) {
                respond(device, requestId, BluetoothGatt.GATT_INVALID_OFFSET)
            } else {
                respond(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, value.copyOfRange(offset, value.size))
            }
        }

        override fun onDescriptorWriteRequest(
            device: BluetoothDevice,
            requestId: Int,
            descriptor: BluetoothGattDescriptor,
            preparedWrite: Boolean,
            responseNeeded: Boolean,
            offset: Int,
            value: ByteArray,
        ) {
            val copy = value.copyOf()
            onHandler {
                val enable = copy.contentEquals(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)
                val disable = copy.contentEquals(BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE)
                val supported = descriptor.uuid == CCCD_UUID && !preparedWrite && offset == 0 && (enable || disable)
                if (!supported) {
                    if (responseNeeded) respond(device, requestId, BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED)
                    return@onHandler
                }
                if (responseNeeded) respond(device, requestId, BluetoothGatt.GATT_SUCCESS)
                if (enable) subscribed(device) else unsubscribed(device)
            }
        }

        override fun onCharacteristicWriteRequest(
            device: BluetoothDevice,
            requestId: Int,
            characteristic: BluetoothGattCharacteristic,
            preparedWrite: Boolean,
            responseNeeded: Boolean,
            offset: Int,
            value: ByteArray,
        ) {
            val chunk = value.copyOf()
            onHandler {
                // 長い書き込みは使わない(断片の大きさを MTU に収めているため)
                if (characteristic.uuid != CARD_UUID || preparedWrite || offset != 0) {
                    if (responseNeeded) respond(device, requestId, BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED)
                    return@onHandler
                }
                // 応答してから core に渡す。core の処理が長引いても相手の書き込みを待たせない
                if (responseNeeded) respond(device, requestId, BluetoothGatt.GATT_SUCCESS)
                send(BleEvent.ChunkReceived(peerOf(device), chunk))
            }
        }

        override fun onNotificationSent(device: BluetoothDevice, status: Int) = onHandler {
            val peer = peerOf(device)
            if (!subscribers.containsKey(peer)) return@onHandler
            if (status == BluetoothGatt.GATT_SUCCESS) {
                send(BleEvent.NotifySent(peer))
            } else {
                Log.w(TAG, "Notify の送信に失敗したので切る: ${peer.masked()} status=$status")
                server?.cancelConnection(device)
            }
        }
    }

    private fun newCard() = BluetoothGattCharacteristic(
        CARD_UUID,
        BluetoothGattCharacteristic.PROPERTY_WRITE or BluetoothGattCharacteristic.PROPERTY_NOTIFY,
        BluetoothGattCharacteristic.PERMISSION_WRITE,
    ).apply {
        addDescriptor(
            BluetoothGattDescriptor(
                CCCD_UUID,
                BluetoothGattDescriptor.PERMISSION_READ or BluetoothGattDescriptor.PERMISSION_WRITE,
            ),
        )
    }

    private fun peerOf(device: BluetoothDevice) = PERIPHERAL_PEER_PREFIX + device.address

    private fun respond(device: BluetoothDevice, requestId: Int, status: Int, offset: Int = 0, value: ByteArray? = null) {
        server?.sendResponse(device, requestId, status, offset, value)
    }

    private fun subscribed(device: BluetoothDevice) {
        val peer = peerOf(device)
        // 購読し直しの通知で、送信の途中の状態を作り直さない
        if (subscribers.put(peer, device) != null) return
        val mtu = mtus[device.address] ?: DEFAULT_MTU
        send(BleEvent.Subscribed(peer, (mtu - ATT_HEADER_LEN).toUInt()))
    }

    /** 切断と購読の解除のどちらでも呼ぶ。購読していなければ何も伝えず、二重にも伝えない */
    private fun unsubscribed(device: BluetoothDevice) {
        val peer = peerOf(device)
        if (subscribers.remove(peer) != null) send(BleEvent.Disconnected(peer))
    }

    // ---------------------------------------------------------------- API 33 の前後で形が違う操作

    @Suppress("DEPRECATION") // 31/32 には値を渡す形がない
    private fun notifyCharacteristicChanged(device: BluetoothDevice, value: ByteArray): Boolean {
        val server = server ?: return false
        return if (Build.VERSION.SDK_INT >= 33) {
            server.notifyCharacteristicChanged(device, card, false, value) == BluetoothStatusCodes.SUCCESS
        } else {
            card.value = value
            server.notifyCharacteristicChanged(device, card, false)
        }
    }
}
