import "./AwayScreen.css";
import { displayName } from "../../format";
import { Avatar } from "../../pixel/Avatar";
import { Sprite } from "../../pixel/Sprite";
import { Shiori } from "./Shiori";
import { formatCount, formatDuration, formatProgress } from "./text";
import { ART_PALETTE, TOOL_ART } from "./toolArt";
import type { AwayReport, MetPerson } from "./types";

interface Props {
  report: AwayReport;
  onClose: () => void;
}

const FULL_LIMIT_SECS = 24 * 3600;

const percent = (books: number, size: number) => `${(books / size) * 100}%`;

/** 新しくすれちがった人と、また会った人の一言 */
function MetRow({ person }: { person: MetPerson }) {
  const up = person.stars > person.stars_before;
  const detail = person.first
    ? `★${person.stars} ・ 6時間 手伝ってくれる`
    : up
      ? `★${person.stars_before} → ★${person.stars}`
      : person.meets_to_next_star === null
        ? `★${person.stars}`
        : `★${person.stars + 1}まで あと${person.meets_to_next_star}回`;
  return (
    <li className="library-away__met">
      <span className="library-away__face library-away__face--bob">
        <Avatar publicKey={person.id} crop="bust" />
      </span>
      <div className="library-away__met-text">
        <p className="library-away__line">
          <span className="library-away__name">{displayName(person.name)}</span>
          <span>{person.first ? "さんとすれちがった!" : "さんにまた会った!"}</span>
        </p>
        <p>{detail}</p>
      </div>
    </li>
  );
}

/** ゲームを開いたときに、留守の間の進みを見せる「おかえり」画面。真ん中の一覧だけがスクロールする */
export function AwayScreen({ report, onClose }: Props) {
  const rows = [
    ...report.helpers
      .filter((h) => h.books > 0)
      .map((h) => ({
        key: h.id,
        icon: <Avatar publicKey={h.id} crop="bust" />,
        name: displayName(h.name),
        note: h.left ? "帰った" : "",
        books: h.books,
      })),
    { key: "truck", icon: <Sprite bitmap={TOOL_ART.truck} palette={ART_PALETTE} scale={3} />, name: "ブックトラック", note: "", books: report.trucks },
    { key: "sorter", icon: <Sprite bitmap={TOOL_ART.sorter} palette={ART_PALETTE} scale={3} />, name: "仕分け機", note: "", books: report.sorters },
  ].filter((row) => row.books > 0);

  return (
    <section className="library-away" aria-label="おかえり">
      <header className="library-away__head">
        <h2>おかえり!</h2>
        <p>
          留守にしていた時間 {formatDuration(report.secs)} / 上限 {formatDuration(report.limit_secs)}
        </p>
      </header>

      <div className="library-away__body">
        <div className="library-away__total">
          <p>留守の間に、みんなが調べてくれた</p>
          <p className="library-away__books">+{formatCount(report.books)} 冊</p>
          <Shiori amount={report.books} />
        </div>

        <div>
          <p className="library-away__progress">
            <span>第{report.library}書庫</span>
            <span>
              {formatProgress(report.checked_before)} → {formatProgress(report.checked)} / {formatProgress(report.size)} 冊
            </span>
          </p>
          <div className="library-away__bar">
            <span style={{ width: percent(report.checked_before, report.size), background: "var(--mint)" }} />
            <span style={{ width: percent(report.checked - report.checked_before, report.size), background: "var(--yellow)" }} />
          </div>
        </div>

        {rows.length > 0 && (
          <ul className="library-away__rows">
            {rows.map((row) => (
              <li key={row.key} className="library-away__row">
                <span className="library-away__face">{row.icon}</span>
                <span className="library-away__row-name">
                  <span className="library-away__name">{row.name}</span>
                  {row.note && <small>{row.note}</small>}
                </span>
                <span>+{formatCount(row.books)} 冊</span>
              </li>
            ))}
          </ul>
        )}

        {report.met.length > 0 && (
          <ul className="library-away__mets">
            {report.met.map((person) => (
              <MetRow key={person.id} person={person} />
            ))}
          </ul>
        )}

        {report.capped && (
          <p className="library-away__capped">
            上限の{formatDuration(report.limit_secs)}で止まりました
            {report.limit_secs < FULL_LIMIT_SECS && "。休憩室を建てると、24時間まで進みます"}
          </p>
        )}
      </div>

      <footer className="library-away__foot">
        <button className="px-button library-away__go" onClick={onClose}>
          書庫へ
        </button>
      </footer>
    </section>
  );
}
