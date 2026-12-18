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
