import { Logo } from "./Logo";
import "./slides.css";

export function Tech() {
  return (
    <div className="page">
      <h2 className="title title--small">核は Rust。端末ごとに言語を合わせる。</h2>
      <div className="arch">
        <section className="node node--swift pop" style={{ ["--i" as string]: 0 }}>
          <header>
            <Logo name="swift" />
            <div>
              <p className="node-en">Mac / iPhone</p>
              <h3>Swift</h3>
            </div>
          </header>
          <dl>
            <dt>CoreBluetooth</dt>
            <dd>Bluetooth の送受信</dd>
          </dl>
        </section>
        <p className="link link--swift pop" style={{ ["--i" as string]: 1 }}>
          <b>uniffi</b>
        </p>

        <section className="node node--kotlin pop" style={{ ["--i" as string]: 0 }}>
          <header>
            <Logo name="kotlin" />
            <div>
              <p className="node-en">Android</p>
              <h3>Kotlin</h3>
            </div>
          </header>
          <ul>
            <li>広告とスキャン</li>
            <li>常駐サービス</li>
            <li>署名鍵の保管</li>
          </ul>
        </section>
        <p className="link link--kotlin pop" style={{ ["--i" as string]: 1 }}>
          <b>uniffi</b>
        </p>

        <section className="node node--core pop" style={{ ["--i" as string]: 1 }}>
          <header>
            <Logo name="rust" />
            <div>
              <p className="node-en">共通の核</p>
              <h3>Rust core</h3>
            </div>
          </header>
          <ul>
            <li>署名の検証(Ed25519)</li>
            <li>カードの形式(CBOR)</li>
            <li>履歴の保存(SQLite)</li>
            <li className="hot">Bluetooth の判断</li>
          </ul>
          <p className="core-note">いつ接続し、何を送るかは core が決める。OS 側は取り次ぐだけ。</p>
        </section>

        <p className="link link--tauri pop" style={{ ["--i" as string]: 2 }}>
          <b>直接リンク</b>
        </p>
        <section className="node node--tauri pop" style={{ ["--i" as string]: 2 }}>
          <p className="node-en">Android の画面</p>
          <h3>Tauri アプリ</h3>
          <dl>
            <div>
              <Logo name="react" />
              <dt>React</dt>
              <dd>画面</dd>
            </div>
            <div>
              <Logo name="tauri" />
              <dt>Tauri(Rust)</dt>
              <dd>core を直接使う</dd>
            </div>
            <div>
              <span className="logo" />
              <dt>プラグイン</dt>
              <dd>Kotlin を操作する</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
