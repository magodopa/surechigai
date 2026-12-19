import "./slides.css";

const DONE = [
  "BLE で近くの人とカードを交換(署名つき)",
  "すれ違い履歴を端末内に保存(SQLite)",
  "広場・みんな・喫茶・書庫・アバター作成",
  "core は cargo test で自動テスト",
];

const LIMITS = [
  "アバターを相手に届ける仕組み(いまは端末内だけ)",
  "BLE は実機でしか確認できない(自動テストは core まで)",
];

export function Tech() {
  return (
    <div className="page">
      <h2 className="title title--small">核は Rust。画面から共通で使う。</h2>
      <p className="stack pop" style={{ ["--i" as string]: 0 }}>
        Rust core <span>→ uniffi →</span> Swift <span>／</span> Tauri(React)
      </p>
      <div className="columns">
        <section className="column pop" style={{ ["--i" as string]: 1 }}>
          <h3>動いている</h3>
          <ul>
            {DONE.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <section className="column column--limits pop" style={{ ["--i" as string]: 2 }}>
          <h3>まだ・制約</h3>
          <ul>
            {LIMITS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
