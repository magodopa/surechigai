package dev.surechigai.spike

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.ParcelUuid
import android.os.PowerManager
import android.os.SystemClock
import uniffi.surechigai_core.Engine
import uniffi.surechigai_core.generateSecretKey
import java.util.Locale
import java.util.UUID

/** 画面から渡す設定。bit が -1 なら目印からの接続をしない */
data class SpikeConfig(val trials: Int, val gap: Int, val bit: Int, val noAdv: Boolean)

/** Tauri / Activity に依存しない。OS が新しいプロセスで起こしても単独で動く。状態は handler スレッドだけが触る */
class KeepAliveService : Service() {
    companion object {
        const val ACTION_STOP = "dev.surechigai.spike.STOP"
        const val ACTION_START = "dev.surechigai.spike.START"
        const val PREFS = "spike_cfg"
        private const val CHANNEL = "spike"
        private const val NOTIFICATION_ID = 1
        private const val TRIAL_TIMEOUT_MS = 300_000L
        private const val PREV_CONN_WAIT_MS = 10_000L
        private const val SCAN_RESTART_MS = 20 * 60_000L
        private const val LOG_INTERVAL_MS = 30_000L
        private const val OUT_RETRY_MS = 60_000L
        private const val OUT_CONNECT_TIMEOUT_MS = 30_000L
        private const val OUT_AFTER_CONNECTED_MS = 10_000L
        private val SERVICE_UUID = UUID.fromString("7B2E1A10-5C3D-4E8F-9A61-0D5B7C3E2F44")
        private val CARD_UUID = UUID.fromString("7B2E1A11-5C3D-4E8F-9A61-0D5B7C3E2F44")
        private val SERVICE_PARCEL = ParcelUuid(SERVICE_UUID)
        private val nextId = java.util.concurrent.atomic.AtomicInteger(1)

        /** 画面表示用。ログ以外の現在状態(handler スレッドが書き、プラグインが読む) */
        @Volatile var phase: String = "idle"
        @Volatile var summary: String = ""

        fun config(ctx: Context): SpikeConfig {
            val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            return SpikeConfig(p.getInt("trials", 12), p.getInt("gap", 60), p.getInt("bit", -1), p.getBoolean("noAdv", false))
        }

        fun saveConfig(ctx: Context, c: SpikeConfig) {
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putInt("trials", c.trials).putInt("gap", c.gap).putInt("bit", c.bit)
                .putBoolean("noAdv", c.noAdv).putBoolean("active", true).apply()
        }

        fun setActive(ctx: Context, on: Boolean) =
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("active", on).apply()

        fun isActive(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("active", false)

        fun rejectMode(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("reject", false)

        fun setReject(ctx: Context, on: Boolean) =
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("reject", on).apply()
    }

    private val id = nextId.getAndIncrement()
    private var thread: HandlerThread? = null
    private lateinit var handler: Handler
    private var engine: Engine? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var cfg = SpikeConfig(12, 60, -1, false)

    // 実行の世代。遅延実行されるラムダは、世代が変わっていたら何もしない
    private var gen = 0

    // GATT サーバー
    private var server: BluetoothGattServer? = null
    private var serverReady = false
    private var runRequested = false
    private val serverConns = HashSet<String>()
    private val peerKeys = HashMap<String, String>()
    private var connSeq = 0

    // 試行
    private var trialN = 0
    private var trialActive = false
    private var trialDone = false
    private var trialStartRt = 0L
    private var advCb: AdvertiseCallback? = null
    private var okCount = 0
    private var timeoutCount = 0
    private var failCount = 0
    private val okTimes = ArrayList<Long>()

    // スキャン
    private var scanning = false
    private val lastLogged = HashMap<String, Long>()

    // 目印からの接続(1台ずつ)
    private var outGatt: BluetoothGatt? = null
    private var outMtu = 23
    private var outChunks: List<ByteArray> = emptyList()
    private var outIdx = 0
    private var outStartRt = 0L
    private var outConnectedRt = 0L
    private var outDone = false
    private val outLastTry = HashMap<String, Long>()

    private fun log(event: String) = SpikeLog.log(event, serviceId = id)
    private fun now() = SystemClock.elapsedRealtime()
    private fun secs(ms: Long) = String.format(Locale.ROOT, "%.1fs", ms / 1000.0)
    private fun short(addr: String) = "..${addr.takeLast(5)}"
    private fun hex(b: ByteArray) = b.joinToString("") { "%02X".format(it) }
    private fun screen() = if ((getSystemService(POWER_SERVICE) as PowerManager).isInteractive) "on" else "off"
    private fun adapter() = (getSystemService(BLUETOOTH_SERVICE) as BluetoothManager).adapter
    private fun reject() = rejectMode(this)

    // ---------------------------------------------------------------- ライフサイクル

    override fun onCreate() {
        super.onCreate()
        SpikeLog.init(this)
        log("SERVICE_CREATE")
        NativeLib.ensureLoaded()

        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "spike", NotificationManager.IMPORTANCE_LOW))
        val stop = PendingIntent.getService(
            this, 0,
            Intent(this, KeepAliveService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE
        )
        val notification = Notification.Builder(this, CHANNEL)
            .setContentTitle("spike running")
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setOngoing(true)
            .addAction(Notification.Action.Builder(null, "Stop", stop).build())
            .build()
        try {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } catch (e: Exception) {
            log("START_FOREGROUND_FAIL ${e.stackTraceToString()}")
        }

        thread = HandlerThread("spike-service").also { it.start() }
        handler = Handler(thread!!.looper)
        handler.post { setup() }
    }

    private fun setup() {
        try {
            engine = Engine(generateSecretKey()).also { it.setProfile("spike-android", "hello from android", ByteArray(0)) }
        } catch (e: Throwable) {
            log("CORE_SETUP_FAIL ${e.stackTraceToString()}")
        }
        openServer()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        log("SERVICE_START_COMMAND intent=${if (intent == null) "null" else intent.action} flags=$flags")
        if (intent?.action == ACTION_STOP) {
            setActive(this, false)
            phase = "idle"
            stopSelf()
            return START_NOT_STICKY
        }
        val c: SpikeConfig
        if (intent?.action == ACTION_START) {
            c = SpikeConfig(
                intent.getIntExtra("trials", 12), intent.getIntExtra("gap", 60),
                intent.getIntExtra("bit", -1), intent.getBooleanExtra("noAdv", false)
            )
            saveConfig(this, c)
        } else {
            // START_STICKY での復帰(intent が null)。止められていたら復帰しない
            if (!isActive(this)) {
                stopSelf()
                return START_NOT_STICKY
            }
            c = config(this)
            log("SERVICE_RESUMED_FROM_STICKY trials=${c.trials} gap=${c.gap}")
        }
        handler.post { startRun(c) }
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        log("SERVICE_TASK_REMOVED")
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        log("SERVICE_DESTROY")
        handler.post { shutdown() }
        thread?.quitSafely()
        releaseLock()
        super.onDestroy()
    }

    private fun shutdown() {
        gen++
        stopAdv()
        stopScan()
        closeOut()
        try { server?.close() } catch (e: Throwable) { log("SERVER_CLOSE_FAIL $e") }
        server = null
        releaseLock()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    // ---------------------------------------------------------------- 実行の開始と終了

    private fun startRun(c: SpikeConfig) {
        gen++
        stopAdv()
        stopScan()
        releaseLock()
        trialActive = false
        cfg = c
        trialN = 0
        trialStartRt = now()
        okCount = 0; timeoutCount = 0; failCount = 0
        okTimes.clear()
        runRequested = true
        log("RUN_START trials=${c.trials} gap=${c.gap} bit=${if (c.bit < 0) "-" else c.bit.toString()} noAdv=${c.noAdv} reject=${reject()}")
        if (c.noAdv) log("ADV_OFF")
        startScan()
        if (serverReady) beginAfterServer()
    }

    private fun beginAfterServer() {
        if (!runRequested) return
        runRequested = false
        if (cfg.noAdv) {
            phase = "noadv"; updateSummary()
        } else if (cfg.trials == 0) {
            phase = "continuous"; updateSummary()
            startAdv()
        } else {
            // 測定用の割り切り: Doze で Handler の遅延が延びないよう、試行中は CPU を起こしておく。実運用では使わない
            acquireLock()
            beginTrial(1, 0, gen)
        }
    }

    private fun acquireLock() {
        if (wakeLock == null) {
            wakeLock = (getSystemService(POWER_SERVICE) as PowerManager)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "spike:trial").also { it.setReferenceCounted(false) }
        }
        wakeLock?.acquire()
    }

    private fun releaseLock() {
        try { wakeLock?.takeIf { it.isHeld }?.release() } catch (e: Throwable) { log("WAKELOCK_RELEASE_FAIL $e") }
    }

    private fun updateSummary() {
        summary = if (cfg.trials > 0 && !cfg.noAdv) "trial $trialN/${cfg.trials} ok=$okCount timeout=$timeoutCount fail=$failCount ${statsText()}"
        else "ok=$okCount"
    }

    private fun statsText(): String {
        if (okTimes.isEmpty()) return "min=- median=- max=-"
        val s = okTimes.sorted()
        val med = if (s.size % 2 == 1) s[s.size / 2] else (s[s.size / 2 - 1] + s[s.size / 2]) / 2
        return "min=${secs(s.first())} median=${secs(med)} max=${secs(s.last())}"
    }

    // ---------------------------------------------------------------- 自動試行

    private fun beginTrial(n: Int, waited: Long, g: Int) {
        if (g != gen) return
        if (serverConns.isNotEmpty() && waited < PREV_CONN_WAIT_MS) {
            handler.postDelayed({ beginTrial(n, waited + 200, g) }, 200)
            return
        }
        if (serverConns.isNotEmpty()) log("PREV_CONN_REMAINS count=${serverConns.size}")
        trialN = n
        trialDone = false
        trialActive = true
        trialStartRt = now()
        phase = "advertising"; updateSummary()
        log("TRIAL_START n=$n/${cfg.trials} reject=${reject()} screen=${screen()}")
        startAdv()
        handler.postDelayed({
            if (g == gen && trialActive && trialN == n) {
                timeoutCount++
                log("TRIAL_TIMEOUT n=$n t=${secs(now() - trialStartRt)}")
                endTrial()
            }
        }, TRIAL_TIMEOUT_MS)
    }

    private fun endTrial() {
        trialActive = false
        stopAdv()
        if (trialN >= cfg.trials) {
            log("TRIALS_DONE ok=$okCount timeout=$timeoutCount fail=$failCount ${statsText()}")
            phase = "done"; updateSummary()
            setActive(this, false)
            stopSelf()
            return
        }
        phase = "gap"; updateSummary()
        val g = gen
        val next = trialN + 1
        handler.postDelayed({ beginTrial(next, 0, g) }, cfg.gap * 1000L)
    }

    private fun onCardComplete(name: String) {
        if (cfg.trials == 0) {
            // 連続広告モード: 試行はないが、拒否解除後の成功を見るために n=0 で出す
            okCount++
            log("TRIAL_OK n=0 t=${secs(now() - trialStartRt)} name=$name")
            updateSummary()
            return
        }
        if (!trialActive) {
            log("CARD_OUTSIDE_TRIAL name=$name")
            return
        }
        val t = now() - trialStartRt
        okCount++
        okTimes.add(t)
        trialDone = true
        log("TRIAL_OK n=$trialN t=${secs(t)} name=$name")
        endTrial()
    }

    // ---------------------------------------------------------------- 広告

    private fun startAdv() {
        if (trialStartRt == 0L) trialStartRt = now()
        val advertiser = adapter()?.bluetoothLeAdvertiser
        if (advertiser == null) {
            log("ADV_UNAVAILABLE")
            advFailed()
            return
        }
        val g = gen
        val n = trialN
        val cb = object : AdvertiseCallback() {
            override fun onStartSuccess(s: AdvertiseSettings) { handler.post { if (g == gen) log("ADV_OK t=${secs(now() - trialStartRt)}") } }
            override fun onStartFailure(code: Int) {
                handler.post {
                    if (g != gen) return@post
                    log("ADV_FAIL code=$code")
                    if (trialN == n) advFailed()
                }
            }
        }
        advCb = cb
        try {
            advertiser.startAdvertising(
                AdvertiseSettings.Builder()
                    .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED)
                    .setConnectable(true)
                    .build(),
                AdvertiseData.Builder().setIncludeDeviceName(false).addServiceUuid(SERVICE_PARCEL).build(),
                cb
            )
        } catch (e: Throwable) {
            log("ADV_START_EXCEPTION ${e.stackTraceToString()}")
            advFailed()
        }
    }

    /** 広告が始まらなかった試行は失敗として数え、次へ進む(連続モードでは何もしない) */
    private fun advFailed() {
        if (cfg.trials > 0 && trialActive) {
            failCount++
            log("TRIAL_ADV_FAIL n=$trialN")
            endTrial()
        }
    }

    private fun stopAdv() {
        val cb = advCb ?: return
        advCb = null
        try { adapter()?.bluetoothLeAdvertiser?.stopAdvertising(cb) } catch (e: Throwable) { log("ADV_STOP_FAIL $e") }
    }

    // ---------------------------------------------------------------- GATT サーバー

    private fun openServer() {
        try {
            val s = (getSystemService(BLUETOOTH_SERVICE) as BluetoothManager).openGattServer(this, serverCallback)
            if (s == null) {
                log("SERVER_FAIL open returned null")
                return
            }
            server = s
            val svc = BluetoothGattService(SERVICE_UUID, BluetoothGattService.SERVICE_TYPE_PRIMARY)
            svc.addCharacteristic(
                BluetoothGattCharacteristic(
                    CARD_UUID, BluetoothGattCharacteristic.PROPERTY_WRITE, BluetoothGattCharacteristic.PERMISSION_WRITE
                )
            )
            if (!s.addService(svc)) log("SERVER_FAIL addService returned false")
        } catch (e: Throwable) {
            log("SERVER_FAIL ${e.stackTraceToString()}")
        }
    }

    private val serverCallback = object : BluetoothGattServerCallback() {
        override fun onServiceAdded(status: Int, service: BluetoothGattService) {
            handler.post {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    log("SERVER_FAIL onServiceAdded status=$status")
                    return@post
                }
                log("SERVER_READY")
                serverReady = true
                beginAfterServer()
            }
        }

        override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) {
            val addr = device.address
            handler.post {
                if (newState == BluetoothProfile.STATE_CONNECTED) {
                    serverConns.add(addr)
                    // 接続ごとの連番で peer を分け、切断をまたいで受信途中の状態が混ざらないようにする
                    peerKeys[addr] = "$addr#${++connSeq}"
                    if (trialActive) log("TRIAL_CONNECTED n=$trialN t=${secs(now() - trialStartRt)} addr=${short(addr)}")
                    else log("SERVER_CONNECTED addr=${short(addr)}")
                } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    serverConns.remove(addr)
                    peerKeys.remove(addr)
                    if (cfg.trials > 0) {
                        log("TRIAL_DISCONNECTED n=$trialN t=${secs(now() - trialStartRt)} addr=${short(addr)} status=$status done=$trialDone")
                    } else {
                        log("SERVER_DISCONNECTED addr=${short(addr)} status=$status")
                    }
                }
            }
        }

        override fun onCharacteristicWriteRequest(
            device: BluetoothDevice, requestId: Int, characteristic: BluetoothGattCharacteristic,
            preparedWrite: Boolean, responseNeeded: Boolean, offset: Int, value: ByteArray?
        ) {
            val addr = device.address
            val v = value ?: ByteArray(0)
            handler.post { onWrite(device, addr, requestId, characteristic.uuid, preparedWrite, responseNeeded, offset, v) }
        }
    }

    private fun respond(device: BluetoothDevice, requestId: Int, needed: Boolean, status: Int, offset: Int = 0) {
        if (!needed) return
        try { server?.sendResponse(device, requestId, status, offset, null) } catch (e: Throwable) { log("RESPOND_FAIL $e") }
    }

    private fun onWrite(
        device: BluetoothDevice, addr: String, requestId: Int, uuid: UUID,
        prepared: Boolean, needed: Boolean, offset: Int, value: ByteArray
    ) {
        if (uuid != CARD_UUID || prepared || offset != 0) {
            log("WRITE_UNSUPPORTED addr=${short(addr)} prepared=$prepared offset=$offset")
            respond(device, requestId, needed, BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED)
            return
        }
        if (reject()) {
            log("WRITE_REJECTED n=$trialN t=${secs(now() - trialStartRt)}")
            respond(device, requestId, needed, BluetoothGatt.GATT_FAILURE)
            return
        }
        val e = engine
        if (e == null) {
            respond(device, requestId, needed, BluetoothGatt.GATT_FAILURE)
            return
        }
        val peer = peerKeys.getOrPut(addr) { "$addr#${++connSeq}" }
        val received = try {
            e.receiveChunk(peer, value, System.currentTimeMillis().toULong() / 1000u)
        } catch (ex: Throwable) {
            log("CORE_RECEIVE_ERROR addr=${short(addr)} $ex")
            respond(device, requestId, needed, BluetoothGatt.GATT_FAILURE)
            return
        }
        respond(device, requestId, needed, BluetoothGatt.GATT_SUCCESS)
        if (received != null) onCardComplete(received.name)
    }

    // ---------------------------------------------------------------- 目印のスキャン

    private val scanCallback = object : ScanCallback() {
        override fun onScanResult(type: Int, r: ScanResult) {
            val device = r.device
            val rssi = r.rssi
            val rec = r.scanRecord
            val mfg = rec?.getManufacturerSpecificData(0x004C)
            val hasUuid = rec?.serviceUuids?.contains(SERVICE_PARCEL) == true
            handler.post { onScanHit(device, rssi, mfg, hasUuid) }
        }

        override fun onScanFailed(code: Int) { handler.post { log("SCAN_FAIL code=$code") } }
    }

    private fun startScan() {
        try {
            val scanner = adapter()?.bluetoothLeScanner
            if (scanner == null) {
                log("SCAN_UNAVAILABLE")
                return
            }
            lastLogged.clear()
            scanner.startScan(
                listOf(
                    ScanFilter.Builder().setServiceUuid(SERVICE_PARCEL).build(),
                    ScanFilter.Builder().setManufacturerData(0x004C, byteArrayOf(0x01), byteArrayOf(0xFF.toByte())).build()
                ),
                ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build(),
                scanCallback
            )
            scanning = true
            val g = gen
            handler.postDelayed({ if (g == gen) { stopScan(); startScan() } }, SCAN_RESTART_MS)
        } catch (e: Throwable) {
            log("SCAN_START_FAIL ${e.stackTraceToString()}")
        }
    }

    private fun stopScan() {
        if (!scanning) return
        scanning = false
        try { adapter()?.bluetoothLeScanner?.stopScan(scanCallback) } catch (e: Throwable) { log("SCAN_STOP_FAIL $e") }
    }

    private fun logLimited(key: String, line: String) {
        val t = now()
        if (t - (lastLogged[key] ?: -LOG_INTERVAL_MS) < LOG_INTERVAL_MS) return
        lastLogged[key] = t
        log(line)
    }

    private fun onScanHit(device: BluetoothDevice, rssi: Int, mfg: ByteArray?, hasUuid: Boolean) {
        val addr = device.address
        // UUID で見つかった相手(前面の iPad)には接続しない。目印だけで接続できたかを見分けるため
        if (hasUuid) logLimited("U$addr", "SCAN_UUID addr=${short(addr)} rssi=$rssi")
        if (mfg != null && mfg.isNotEmpty() && mfg[0] == 0x01.toByte()) {
            val h = hex(mfg)
            if (mfg.size == 17) {
                // 先頭バイトの最上位ビットを 0 番とする
                val bits = ArrayList<Int>()
                for (i in 0 until 16) for (b in 0 until 8) if ((mfg[1 + i].toInt() shr (7 - b)) and 1 == 1) bits.add(i * 8 + b)
                logLimited("O$addr$h", "OVERFLOW addr=${short(addr)} rssi=$rssi hex=${h.substring(2)} bits=$bits")
                if (cfg.bit in bits) maybeConnect(device)
            } else {
                logLimited("O$addr$h", "OVERFLOW addr=${short(addr)} rssi=$rssi len=${mfg.size} hex=$h")
            }
        }
    }

    // ---------------------------------------------------------------- 目印からの接続

    private fun maybeConnect(device: BluetoothDevice) {
        if (cfg.bit < 0 || outGatt != null || engine == null) return
        val addr = device.address
        val t = now()
        if (t - (outLastTry[addr] ?: -OUT_RETRY_MS) < OUT_RETRY_MS) return
        outLastTry[addr] = t
        log("OUT_CONNECT addr=${short(addr)}")
        outDone = false
        outIdx = 0
        outMtu = 23
        outConnectedRt = 0L
        outStartRt = t
        try {
            outChunks = emptyList()
            // API 23 以上で transport 指定可
            outGatt = device.connectGatt(this, false, outCallback, BluetoothDevice.TRANSPORT_LE)
        } catch (ex: Throwable) {
            log("OUT_FAIL connectGatt $ex")
            outGatt = null
            return
        }
        if (outGatt == null) {
            log("OUT_FAIL connectGatt null")
            return
        }
        val g = outGatt
        handler.postDelayed({ if (outGatt === g && !outDone && outConnectedRt == 0L) outFail("timeout connect") }, OUT_CONNECT_TIMEOUT_MS)
    }

    private val outCallback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
            handler.post {
                if (gatt !== outGatt) return@post
                if (newState == BluetoothProfile.STATE_CONNECTED) {
                    outConnectedRt = now()
                    val g = gatt
                    handler.postDelayed({ if (outGatt === g && !outDone) outFail("timeout after connected") }, OUT_AFTER_CONNECTED_MS)
                    if (!gatt.requestMtu(517)) onOutMtu(gatt, 23)
                } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    if (!outDone) log("OUT_FAIL disconnected status=$status")
                    closeOut()
                }
            }
        }

        override fun onMtuChanged(gatt: BluetoothGatt, mtu: Int, status: Int) {
            handler.post { if (gatt === outGatt) onOutMtu(gatt, if (status == BluetoothGatt.GATT_SUCCESS) mtu else 23) }
        }

        override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
            handler.post { if (gatt === outGatt) onOutServices(gatt, status) }
        }

        override fun onCharacteristicWrite(gatt: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) {
            handler.post {
                if (gatt !== outGatt || outDone) return@post
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    outFail("write status=$status")
                } else {
                    outIdx++
                    outWriteNext(gatt)
                }
            }
        }
    }

    private fun onOutMtu(gatt: BluetoothGatt, mtu: Int) {
        outMtu = mtu
        log("OUT_CONNECTED mtu=$mtu")
        if (!gatt.discoverServices()) outFail("discoverServices false")
    }

    private fun onOutServices(gatt: BluetoothGatt, status: Int) {
        val c = gatt.getService(SERVICE_UUID)?.getCharacteristic(CARD_UUID)
        if (status != BluetoothGatt.GATT_SUCCESS || c == null) {
            outDone = true
            log("OUT_NO_SERVICE status=$status")
            endOut()
            return
        }
        try {
            outChunks = engine!!.outgoingChunks(minOf(outMtu - 3, 512).toUInt())
        } catch (e: Throwable) {
            outFail("chunks $e")
            return
        }
        outWriteNext(gatt)
    }

    @Suppress("DEPRECATION")
    private fun outWriteNext(gatt: BluetoothGatt) {
        if (outIdx >= outChunks.size) {
            outDone = true
            log("OUT_SENT t=${secs(now() - outStartRt)}")
            endOut()
            return
        }
        val c = gatt.getService(SERVICE_UUID)?.getCharacteristic(CARD_UUID)
        if (c == null) {
            outFail("characteristic lost")
            return
        }
        val v = outChunks[outIdx]
        val ok = try {
            if (Build.VERSION.SDK_INT >= 33) {
                gatt.writeCharacteristic(c, v, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) == BluetoothGatt.GATT_SUCCESS
            } else {
                c.writeType = BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
                c.value = v
                gatt.writeCharacteristic(c)
            }
        } catch (e: Throwable) {
            log("OUT_WRITE_EXCEPTION $e")
            false
        }
        if (!ok) outFail("writeCharacteristic refused idx=$outIdx")
    }

    private fun outFail(reason: String) {
        if (outDone) return
        outDone = true
        log("OUT_FAIL $reason")
        endOut()
    }

    /** 切断を要求し、切断通知で close する。通知が来なくても 2 秒後に close する */
    private fun endOut() {
        val g = outGatt ?: return
        try { g.disconnect() } catch (e: Throwable) { log("OUT_DISCONNECT_FAIL $e") }
        handler.postDelayed({ if (outGatt === g) closeOut() }, 2000)
    }

    private fun closeOut() {
        val g = outGatt ?: return
        outGatt = null
        try { g.close() } catch (e: Throwable) { log("OUT_CLOSE_FAIL $e") }
        log("OUT_CLOSED")
    }
}
