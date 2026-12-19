import "./slides.css";

const PLANS = [
  {
    tag: "こだわり",
    en: "Focus",
    points: ["Android と|iPhone を|Bluetooth でつなぐ", "つなぐのが|いちばん|大変だった"],
  },
  {
    tag: "多くのゲーム",
    en: "Games",
    points: ["喫茶と書庫に|続くゲームを|増やす", "すれ違いで|遊べるものを|もっと"],
  },
  {
    tag: "通信の安定化",
    en: "Stability",
    points: ["交換の取りこぼしを|減らす", "Bluetooth を|安定させる"],
  },
];

export function Highlights() {
  return (
    <div className="page">
      <h2 className="title title--small">こだわったことと、これから。</h2>
      <div className="stages">
        {PLANS.map(({ tag, en, points }, i) => (
          <section className="stage-card pop" style={{ ["--i" as string]: i }} key={en}>
            <p className="stage-en">{en}</p>
            <h3>{tag}</h3>
            <ul>
              {points.map((p) => (
                <li key={p}>
                  {p.split("|").map((phrase) => (
                    <span className="nb" key={phrase}>
                      {phrase}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
