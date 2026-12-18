package dev.surechigai.ble

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import uniffi.surechigai_core.BleAction
import uniffi.surechigai_core.BleEvent
import uniffi.surechigai_core.Engine
import uniffi.surechigai_core.EngineException

/** BLE を使えない理由。画面に表示する */
enum class BleProblem { BLUETOOTH_OFF, ADVERTISE_UNSUPPORTED, ADVERTISE_FAILED, SCAN_FAILED }

/**
 * Android の BLE(広告・スキャン・GATT の両役)。何を送るか、いつ接続し直すかは core が決め、
 * ここは core に出来事を伝えて、返ってきた指示を OS に取り次ぐだけにする。
 * 権限(BLUETOOTH_SCAN / ADVERTISE / CONNECT)は呼び出し側が確認済みの前提。
 *
 * [start] と [stop] は同じスレッドから呼ぶ。[stop] は後片付けが終わるまで戻らない。
 * [onProblem] は BLE 用のスレッドで呼ばれ、問題が解消したら null で呼ばれる。
 * その中から [stop] を呼ぶと、自分の終わりを待って固まるので呼ばないこと。
 * [stop] の後に [onProblem] が呼ばれることはない
 */
class BleRadio(
    context: Context,
    private val engine: Engine,
    private val onProblem: (BleProblem?) -> Unit,
) {
    private val context = context.applicationContext
    private var session: Session? = null

    fun start() {
        if (session == null) session = Session().also { it.begin() }
    }

    fun stop() {
        session?.end()
        session = null
    }

    /**
     * start から stop までの1回分。状態は専用の HandlerThread 1本だけで触る。
     * stop のたびに捨てるので、遅れて届いたコールバックが次の start の状態を変えることはない
     */
    private inner class Session {
        private val thread = HandlerThread("ble-radio").apply { start() }
        private val handler = Handler(thread.looper)
        private val manager = context.getSystemService(BluetoothManager::class.java)
        private val central = BleCentral(context, manager.adapter, handler, ::send) {
            scanProblem = it
            report()
        }
        private val peripheral = BlePeripheral(context, manager, handler, ::send) {
            advertiseProblem = it
            report()
        }

        // 広告とスキャンの問題は別々に起きるので、片方が直ってももう片方の問題は消さない
        private var bluetoothIsOff = false
        private var advertiseProblem: BleProblem? = null
        private var scanProblem: BleProblem? = null

        /** `send` の中でさらに `send` が呼ばれても、出来事の順序が入れ替わらないようにする */
        private val queue = ArrayDeque<BleEvent>()
        private var sending = false
        private var closed = false

        private val stateReceiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                when (intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR)) {
                    BluetoothAdapter.STATE_OFF -> bluetoothOff()
                    BluetoothAdapter.STATE_ON -> bluetoothOn()
                }
            }
        }

        fun begin() {
            // handler を渡して、受信も状態を触るスレッドで行う
            context.registerReceiver(stateReceiver, IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED), null, handler)
            handler.post { if (manager.adapter.isEnabled) bluetoothOn() else bluetoothOff() }
        }

        /**
         * 後片付けが終わるまで戻らない。共有の Engine に古い Session の `BluetoothOff` が、
         * すぐ次の start の `BluetoothOn` より後に届いて、新しい接続の状態を消すのを防ぐため。
         * BLE 用のスレッドの上(onProblem の中など)から呼ぶと、自分の終わりを待って固まる
         */
        fun end() {
            context.unregisterReceiver(stateReceiver)
            handler.postAtFrontOfQueue {
                // 溜まっていた処理や予定済みのやり直し、時間切れの確認は、もう実行しない
                handler.removeCallbacksAndMessages(null)
                central.stop()
                peripheral.stop()
                // 接続の状態を core に捨てさせる。OS が接続を切るので Disconnected は送らない
                send(BleEvent.BluetoothOff)
                closed = true
                thread.quitSafely()
            }
            thread.join()
        }

        /** 止めた後は onProblem を呼ばない */
        private fun report() {
            if (closed) return
            onProblem(if (bluetoothIsOff) BleProblem.BLUETOOTH_OFF else advertiseProblem ?: scanProblem)
        }

        private fun bluetoothOff() {
            central.stop()
            peripheral.stop()
            bluetoothIsOff = true
            advertiseProblem = null
            scanProblem = null
            report()
            send(BleEvent.BluetoothOff)
        }

        private fun bluetoothOn() {
            bluetoothIsOff = false
            report()
            send(BleEvent.BluetoothOn)
        }

        /** これまでの接続と購読を捨て、GATT サーバー → 広告・スキャンの順に始め直す */
        private fun startRadio() {
            central.stop()
            peripheral.stop()
            advertiseProblem = null
            scanProblem = null
            peripheral.start()
            central.start()
        }

        private fun send(event: BleEvent) {
            if (closed) return
            queue.addLast(event)
            if (sending) return
            sending = true
            try {
                while (queue.isNotEmpty()) handle(queue.removeFirst())
            } finally {
                sending = false
            }
        }

        private fun handle(event: BleEvent) {
            val actions = try {
                engine.onEvent(event, (System.currentTimeMillis() / 1000).toULong())
            } catch (e: EngineException) {
                // 保存の失敗など。カードの中身や相手のアドレスはログに出さない
                Log.e(TAG, "core が ${event::class.simpleName} を処理できなかった", e)
                return
            }
            actions.forEach(::run)
        }

        private fun run(action: BleAction) {
            when (action) {
                is BleAction.Connect -> central.connect(action.peer, action.delaySecs)
                is BleAction.Write -> central.write(action.peer, action.chunk)
                is BleAction.Notify -> peripheral.notify(action.peer, action.chunk)
                is BleAction.Disconnect -> central.disconnect(action.peer)
                is BleAction.ScheduleTick ->
                    handler.postDelayed({ send(BleEvent.Tick) }, action.afterSecs.toLong() * 1000)
                BleAction.StartRadio -> startRadio()
                // この API には画面への通知先がない。履歴は core が保存するので、画面は取得し直せばよい
                is BleAction.Received -> Unit
            }
        }
    }
}
