import "./GateScreen.css";
import { useEffect, useState } from "react";
import { api, type HistoryItem } from "../api";
import { displayName } from "../format";
import { formatCount, shortName } from "../games/library/text";
import type { AwayReport } from "../games/library/types";
import { Avatar } from "../pixel/Avatar";

/** 「留守の間に、はなこさんたちが 3,200 冊調べてくれました」。手伝いがいなければ道具だけの文 */
function awayLine({ books, helpers }: AwayReport) {
  const count = formatCount(books);
  if (helpers.length === 0) return `留守の間に、${count} 冊調べました`;
  const who = `${shortName(helpers[0].name)}さん${helpers.length > 1 ? "たち" : ""}`;
  return `留守の間に、${who}が ${count} 冊調べてくれました`;
}

interface Props {
  arrivals: HistoryItem[];
  /** 全員出迎え終わったとき、または「まとめて迎える」を押したとき */
  onDone: () => void;
}

/**
 * ゲート。アプリを開いたときに溜まっていた人を1人ずつ出迎える。
 * 「まとめて迎える」で残りを飛ばせる
 */
export function GateScreen({ arrivals, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const [away, setAway] = useState<AwayReport | null>(null);
  // 読み込み中や失敗のときは、何も出さない
  useEffect(() => {
    let alive = true;
    api.libraryAway().then((report) => alive && setAway(report), () => {});
    return () => {
      alive = false;
    };
  }, []);
  // 出迎え中に新しい人が来ても、開いた時点の顔ぶれで進める
  const [queue] = useState(arrivals);
  const person = queue[index];
  if (!person) return null;
  const last = index === queue.length - 1;
  const firstTime = person.count <= 1;

  return (
    <section className="gate" aria-label="ゲート" aria-live="polite">
      <p className="gate__progress">
        新しく来た人 {index + 1} / {queue.length}
      </p>
      {away && away.books >= 1 && <p className="bubble gate__away">{awayLine(away)}</p>}

      <div className="gate__stage">
        <div className="gate__arch" aria-hidden>
          <span className="gate__sign">ようこそ</span>
        </div>
        <div key={person.id} className="gate__walker">
          <Avatar publicKey={person.id} scale={3} bob />
        </div>
      </div>

      <div className="gate__card" key={`card-${person.id}`}>
        <p className="gate__lead">{firstTime ? "はじめまして！" : `また会えたね！ ${person.count}回目`}</p>
        <h2>{displayName(person.name)}</h2>
        {person.message && <p className="bubble">{person.message}</p>}
        <div className="gate__actions">
          {!last && (
            <button className="px-button" onClick={onDone}>
              まとめて迎える
            </button>
          )}
          <button className="px-button px-button--primary" onClick={() => (last ? onDone() : setIndex(index + 1))}>
            {last ? "広場へ" : "つぎの人"}
          </button>
        </div>
      </div>
    </section>
  );
}
