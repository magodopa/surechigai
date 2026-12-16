# Issue #2 の検証: 背面の iPad と Android が互いを見つけて接続できるか

使い捨ての検証コード。`main` にはマージせず、製品にも使わない。

- Android 側: 実装済み。Windows でビルドした。
- iPad 側: **未実装。Mac で作る。** この文書の「iPad 側で作るもの」に従う。

Mac で Claude Code を使う場合は、このブランチ(`spike/ipad-android`)を開き、「spike/README.md に従って iPad 側を作って」と伝える。

## 用意するもの

- Mac: Xcode、Rust、bun、CocoaPods(`tauri ios init` が使う)
- iPad: iPadOS 17 以上。「設定」→「プライバシーとセキュリティ」→「デベロッパモード」をオンにし、パスコードを設定する
- Android: 12 以上。検証アプリを入れておく

```sh
rustup target add aarch64-apple-ios
cd spike
bun install
```

無料の Apple ID でも iPad に入れられる。ただし7日で起動できなくなる。アプリ ID `dev.surechigai.spike` が使えないと言われたら、手元だけで別の ID に変える。チーム ID はコミットしない。

## iPad と Android の約束

| 項目 | 値 |
|---|---|
| サービス UUID | `7B2E1A10-5C3D-4E8F-9A61-0D5B7C3E2F44` |
| キャラクタリスティック UUID | `7B2E1A11-5C3D-4E8F-9A61-0D5B7C3E2F44`(書き込みのみ、応答あり) |
| 書き込む値 | `Engine.outgoingChunks(mtu:)` が返す断片を、順番に1つずつ |
| 受け取り方 | `Engine.receiveChunk(peer:chunk:nowSecs:)` に渡す。`Received` が返ればカードの完成 |
| 切断 | 接続した側が行う |

製品と違い、カードは接続した側から相手への片道だけ送る。Notify は使わない。

## iPad 側で作るもの

### 構成

- Tauri の iOS 用プラグインとして作る。Swift は別の crate(例: `spike/plugin-ble`)に置く。ひな形は `tauri plugin new` の iOS 用を使う。
- `src-tauri/src/lib.rs` の Android 用の登録にならい、`#[cfg(target_os = "ios")]` で `register_ios_plugin` を呼ぶ。
- `src-tauri` は UniFFI の関数を公開済み(`uniffi_reexport_scaffolding!`)。Swift のバインディングは次のように作り、プラグインの Swift パッケージに入れる。

  ```sh
  # spike/src-tauri/ で実行する。先に iOS 用の静的ライブラリをビルドしておく
  cargo run --manifest-path ../../core/Cargo.toml --bin uniffi-bindgen -- generate \
    --library <ビルドした libspike_lib.a> --language swift --out-dir <出力先>
  ```

- C の関数はアプリ本体の静的ライブラリにある。リンク時に見つからない場合は、シンボルが消されていないかを先に疑う。
- `Info.plist` に次を入れる。
  - `NSBluetoothAlwaysUsageDescription`
  - `UIBackgroundModes`: `bluetooth-central`、`bluetooth-peripheral`

### 動作

1. **探す**: サービス UUID を指定してスキャンし、見つけたらすぐ接続する。カードを送り終えたら切断する。断片の大きさは `min(maximumWriteValueLength(for: .withoutResponse), 512)` とし、書き込みは `.withResponse` で行う。
2. **再試行**: 接続や書き込みに失敗したら切断し、`CBConnectPeripheralOptionStartDelayKey` に30秒を指定して接続し直す。背面では自分のタイマーで30秒待たない。この OS の機能だけで再試行できるかを見るため。
3. **打ち切り**: 接続してから10秒で終わらなければ切断し、失敗として扱う。
4. **成功した相手**: 同じ `identifier` にはもう接続しない。Android は試行ごとに広告をやり直すので、別の相手に見えるはず。同じ `identifier` のままなら、ログに残して報告する。
5. **広告とサーバー**: 同じサービスを公開して広告を出す。Android から書き込まれた断片を core に渡し、カードの完成をログに出す。`offset` が0でない書き込みは拒否する。
6. **やらないこと**: ライブアクティビティ、state restoration、背面で動き続けるための別の手段(音声や位置情報など)。結果が変わってしまうため。

画面には、開始、停止、広告だけの ON/OFF、ログの表示とコピーを置く。

### ログ

ファイルに追記し、1件ごとに書き出す。各行に、時刻(ミリ秒まで)とアプリの状態(`active` / `inactive` / `background`)を入れる。パスコードを設定していれば、`protectedDataWillBecomeUnavailable` の通知で画面ロックも記録できる。

残す出来事: スキャン開始、発見(`identifier` の先頭8文字、RSSI)、接続要求(遅延の秒数)、接続、カードの送信完了、失敗と理由、切断、受信したカードの完成。

## 測り方

### 毎回守ること

- **Xcode から起動したままにしない。** デバッガがつながっていると、iOS がアプリを止めないため、背面の結果にならない。インストール後に Xcode を止め、ケーブルを抜き、iPad のホーム画面から起動し直す。
- アプリスイッチャーで上にスワイプして終了しない。終了すると背面で動かなくなる。
- Split View やステージマネージャを使わず、アプリを完全に隠す。
- 低電力モードを切る。端末どうしは 1〜2m 離す。
- Android も画面を消し、ケーブルを抜く。

### 手順

| # | 確かめること | iPad | Android の設定 | 合格の目安 |
|---|---|---|---|---|
| 1 | 両方のアプリが正しく動く | 前面 | 試行3回 | 3回とも `TRIAL_OK` |
| 2 | 画面オフで見つけられる | 開始してから画面を消す | 試行12回 | 12回とも5分以内に `TRIAL_OK` |
| 3 | 画面オン・背面で見つけられる | 開始してからホーム画面に戻り、画面はつけておく | 試行12回 | 記録する |
| 4 | 長く放置した後も見つけられる | 画面を消して60分以上置く | 60分たってから試行3回 | 3回とも5分以内 |
| 5 | 背面のまま再試行できる | 画面を消す | 試行0回(広告し続ける)、拒否モード ON | `WRITE_REJECTED` が約30秒おきに3回以上。その後、拒否モードを OFF にすると `TRIAL_OK` |
| 6 | Android が背面の iPad を見つけられる | 開始してから画面を消す。画面オンの背面でも行う | 「広告しない」を ON | 下の手順を参照。できなくても失敗としない |

手順2で時間切れが1回でもあれば、回数と状況を記録して相談する。方式を見直すかどうかを決めるため。

### 手順6: 目印のビットを見つける

iOS は背面のアプリの UUID を、Apple 独自の広告の中の1ビットで表す。どのビットになるかは公開されていない。

1. iPad の広告を ON にして背面にし、Android のログで `OVERFLOW` の `bits` を見る。
2. iPad の広告を OFF にして背面にし、消えたビットを探す。
3. ON と OFF をもう一度繰り返し、同じビットが現れて消えることを確かめる。
4. Android の「接続するビット番号」にその番号を入れて始める。
5. `OUT_CONNECTED` の後に `OUT_SENT` が出て、iPad のログにカードの完成が残れば成功。

ビット番号を入れないかぎり、Android は目印の相手に接続しない。ほかの人の Apple 端末に次々と接続しないためなので、推測の番号を入れない。

## 結果の書き方

Issue #2 にコメントする。リポジトリは公開されているので、端末のシリアル番号、Apple ID、チーム ID、人の名前は書かない。

```markdown
## 検証結果: (成立する / 見直しが必要)

- iPad: 機種、iPadOS の版
- Android: 機種、Android の版

| 手順 | 成功 / 試行 | 最短 | 中央値 | 最長 | メモ |
|---|---|---|---|---|---|
| 2. 画面オフ | | | | | |
| 3. 画面オン・背面 | | | | | |
| 4. 60分放置後 | | | | | |

- 再試行(手順5): 間隔は何秒だったか、背面のまま成功したか
- 目印(手順6): 読めたか、ビット番号、接続して送れたか
- Tauri の Swift プラグインから core を呼べたか。リンクなどで必要だった設定
- 確認できなかったこと
```

かかった時間は、Android のログの `TRIAL_OK` の `t` を使う。広告を始めてからカードが届くまでの時間である。

## Android 側のビルド(Windows)

Android SDK と NDK が必要。`ANDROID_HOME` と `NDK_HOME` を設定し、`spike/` で実行する。

```sh
node_modules/.bin/tauri android build --debug --apk --target aarch64
```

Kotlin のバインディングはコミットしていないため、最初のビルドは Kotlin のコンパイルで失敗する。`.so` ができたら `spike/src-tauri/` に移って次を実行し、`spike/` に戻ってもう一度ビルドする。

```sh
# CARGO_TARGET_DIR を設定した場合は、--library をその場所に合わせる
cargo run --locked --manifest-path ../../core/Cargo.toml --bin uniffi-bindgen -- generate \
  --library target/aarch64-linux-android/debug/libspike_lib.so \
  --language kotlin --no-format --out-dir gen/android/app/src/main/java
```
