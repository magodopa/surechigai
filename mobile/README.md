# mobile

iOS と Android で共有する画面(Tauri 2 + React + TypeScript)。Tauri に依存するコードはこのフォルダだけに置く。

## Windows で動かす

BLE は使えない。プロフィールと履歴の表示を確かめるためのもの。

```sh
bun install
bun tauri dev
```

開発ビルドでは、履歴が空のときに見本を3件作る。署名鍵(`secret.key`)と保存先(`surechigai.db`)は、アプリのデータフォルダ(Windows では `%APPDATA%\dev.surechigai.app`)にできる。開発ビルドでは、見本が本番の保存先に混ざらないよう、その中の `dev` フォルダを使う。
