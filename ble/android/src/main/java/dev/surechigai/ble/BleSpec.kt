package dev.surechigai.ble

import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanSettings
import java.util.UUID

/** iOS / Mac 側(app/Sources/BLEService.swift)と同じ値にすること */
internal val SERVICE_UUID: UUID = UUID.fromString("7B2E1A10-5C3D-4E8F-9A61-0D5B7C3E2F44")
internal val CARD_UUID: UUID = UUID.fromString("7B2E1A11-5C3D-4E8F-9A61-0D5B7C3E2F44")

/** Notify の購読に使う標準の記述子(Client Characteristic Configuration) */
internal val CCCD_UUID: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")

/** central の peer の接頭辞。peripheral 側の `c:` と重ならないようにする */
internal const val CENTRAL_PEER_PREFIX = "p:"

/** peripheral の peer の接頭辞 */
internal const val PERIPHERAL_PEER_PREFIX = "c:"

/** ATT のヘッダ分。MTU からこれを引いた長さが1回に送れる最大 */
internal const val ATT_HEADER_LEN = 3

/** MTU の交換が済んでいない相手の MTU(BLE の最小値) */
internal const val DEFAULT_MTU = 23

/** Android 14 以降は最初の要求が必ず 517 になり、以後の要求は無視される */
internal const val REQUESTED_MTU = 517

internal const val TAG = "BleRadio"

/** ログに出す相手の識別子。アドレスの全体は出さない */
internal fun String.masked() = "..." + takeLast(5)

// ---- 実機で測って調整する値 ----

/** 背面の画面オフでも聞く割合が LOW_POWER より多い、中間の設定から始める */
internal const val SCAN_MODE = ScanSettings.SCAN_MODE_BALANCED

/** スキャンと同じく中間の設定から始める */
internal const val ADVERTISE_MODE = AdvertiseSettings.ADVERTISE_MODE_BALANCED

/** 長時間のスキャンは OS に格下げされることがあるので、この間隔でやり直す */
internal const val SCAN_RESTART_MS = 20 * 60 * 1000L

/** OS はスキャンの開始を30秒に5回までに制限する。余裕を見てこれだけ空ける */
internal const val SCAN_MIN_INTERVAL_MS = 10_000L

/** 広告やスキャンが失敗してから、やり直すまでの時間。一時的な失敗で止まったままにしない */
internal const val RETRY_MS = 30_000L

/** connectGatt が返事をしないまま固まることがあるので、接続できなければこの時間で諦める */
internal const val CONNECT_GIVE_UP_MS = 35_000L

/** disconnect() の後に通知が来ない場合に、強制的に閉じるまでの時間 */
internal const val DISCONNECT_GIVE_UP_MS = 2_000L
