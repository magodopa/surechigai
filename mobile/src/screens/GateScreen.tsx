import "./GateScreen.css";
import { useState } from "react";
import type { HistoryItem } from "../api";
import { displayName } from "../format";
import { Avatar } from "../pixel/Avatar";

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
