# mobile

iOS と Android で共有する画面(Tauri 2 + React + TypeScript)。Tauri に依存するコードはこのフォルダだけに置く。

## Windows で動かす

BLE は使えない。プロフィールと履歴の表示を確かめるためのもの。

```sh
bun install
bun tauri dev
```

開発ビルドでは、履歴が空のときに見本を3件作る。署名鍵(`secret.key`)と保存先(`surechigai.db`)は、アプリのデータフォルダ(Windows では `%APPDATA%\dev.surechigai.app`)にできる。開発ビルドでは、見本が本番の保存先に混ざらないよう、その中の `dev` フォルダを使う。

## Android で動かす

Android Studio(SDK と NDK 28.2.13676358)と JDK 17 を入れ、環境変数を設定する。

- `ANDROID_HOME`: Android SDK の場所(Windows では `%LOCALAPPDATA%\Android\Sdk`)
- `NDK_HOME`: `ANDROID_HOME` の下の `ndk\28.2.13676358`
- `JAVA_HOME`: JDK 17

```sh
bun tauri android dev                                    # エミュレーターや実機で動かす
bun tauri android build --debug --apk --target aarch64   # 実機用の APK を作る
```

エミュレーター用の APK は `--target x86_64` で作る。署名鍵は Android Keystore の鍵で暗号化し、バックアップに入らない場所に保存する(`ble/android`)。

### エミュレーターで交換を試す

画面を閉じても通信を続けるため、「すれ違い通信」を ON にするとフォアグラウンドサービス(通知付き)が動く。権限のダイアログは Bluetooth と通知の2つ。

- 2台のエミュレーター(Android 16、emulator 36.2)は、仮想 Bluetooth(netsim)でつながり、そのまま交換できる。`adb -s emulator-5554` のように台を指定する(USB の実機が同時につながっていると指定が要る)
- Bluetooth の切り替え: `adb -s <台> shell cmd bluetooth_manager disable` / `enable`(切ると「Bluetoothがオフです」と出て、入れると再開する)
- 通知の「停止」で止めると、設定も OFF になり、開き直しても勝手に ON に戻らない
- 画面を起動せずに権限を戻すには `adb shell pm revoke / grant dev.surechigai.app android.permission.BLUETOOTH_SCAN`(`BLUETOOTH_ADVERTISE`、`BLUETOOTH_CONNECT`、`POST_NOTIFICATIONS` も同様)
- `adb shell input text` では日本語を打てない。名前やひとことは、WebView のデバッグ(`adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`)から `window.__TAURI_INTERNALS__.invoke("save_profile", { name, message })` で入れられる
