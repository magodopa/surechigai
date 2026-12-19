import "./slides.css";

const STAGES = [
  {
    tag: "集める",
    en: "Sensing",
    points: ["BLE で、|近くの人と|カードを交換", "名前・|ひとこと・|アイコン"],
  },
  {
    tag: "読み解く",
    en: "Processing",
    points: ["署名で、|本物のカードか|検証", "同じ人は|6時間で|数え直す", "材料を|レア度つきで|抽選"],
  },
  {
    tag: "つなげる",
    en: "Actuation",
    points: ["材料が届いて、|喫茶と書庫が|育つ", "留守の成果が|「おかえり」で|見える"],
  },
];

export function Process() {
  return (
    <div className="page">
      <h2 className="title title--small">すれ違いが、データになり、ゲームで返ってくる。</h2>
      <div className="stages">
        {STAGES.map(({ tag, en, points }, i) => (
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
      <p className="future pop" style={{ ["--i" as string]: 3 }}>
        <b>今後</b>履歴から、会える人の傾向を見せる
      </p>
    </div>
  );
}
