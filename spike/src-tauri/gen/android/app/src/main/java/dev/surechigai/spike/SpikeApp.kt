package dev.surechigai.spike

import android.app.Activity
import android.app.Application
import android.bluetooth.BluetoothManager
import android.os.Build
import android.os.Bundle

/** プロセスが起きるたびに(Activity 起動でもサービス再開でも)最初に呼ばれる */
class SpikeApp : Application() {
    override fun onCreate() {
        super.onCreate()
        SpikeLog.init(this)
        SpikeLog.log("PROCESS_START")

        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, e ->
            SpikeLog.log("UNCAUGHT thread=${thread.name} ${e.stackTraceToString()}")
            previous?.uncaughtException(thread, e)
        }

        val adapter = (getSystemService(BLUETOOTH_SERVICE) as BluetoothManager).adapter
        SpikeLog.log(
            "DEVICE model=${Build.MODEL} sdk=${Build.VERSION.SDK_INT} " +
                "multiAdv=${adapter?.isMultipleAdvertisementSupported} " +
                "advertiser=${adapter?.bluetoothLeAdvertiser != null}"
        )

        registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
            override fun onActivityCreated(a: Activity, s: Bundle?) {
                SpikeLog.activityCount.incrementAndGet()
                SpikeLog.log("ACTIVITY_CREATE")
            }
            override fun onActivityDestroyed(a: Activity) {
                SpikeLog.activityCount.decrementAndGet()
                SpikeLog.log("ACTIVITY_DESTROY")
            }
            override fun onActivityStarted(a: Activity) = SpikeLog.log("ACTIVITY_START")
            override fun onActivityStopped(a: Activity) = SpikeLog.log("ACTIVITY_STOP")
            override fun onActivityResumed(a: Activity) {}
            override fun onActivityPaused(a: Activity) {}
            override fun onActivitySaveInstanceState(a: Activity, s: Bundle) {}
        })
    }
}
