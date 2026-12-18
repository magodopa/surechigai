import "./MetBanner.css";
import { useEffect, useRef, useState } from "react";
import { displayName } from "../../format";
import { Avatar } from "../../pixel/Avatar";
import { formatRate, GENRE_COLORS, GENRE_NAMES } from "./text";
import type { MetNotice, MetPerson } from "./types";

interface Props {
  notice: MetNotice;
  onClose: () => void;
}

const SHOW_MS = 3_500;
const MAX_NAMES = 3;
const STAYS = "6時間 手伝ってくれる";

const isUp = (p: MetPerson) => p.stars > p.stars_before;

/** 1人のときの「★」の札と、そのとなりの一言 */
function singleLine(p: MetPerson) {
  if (p.first) return { star: `★${p.stars}`, rest: STAYS };
  if (isUp(p)) return { star: `★${p.stars_before} → ★${p.stars}`, rest: "" };
  return { star: `★${p.stars}`, rest: p.meets_to_next_star === null ? "" : `★${p.stars + 1}まで あと${p.meets_to_next_star}回` };
}

function Banner({ notice, onClose }: Props) {
  // 親が1秒ごとに描き直しても、タイマーは最初からにしない
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const timer = setTimeout(() => onCloseRef.current(), SHOW_MS);
    return () => clearTimeout(timer);
  }, []);

  const { people } = notice;
  const many = people.length > 1;
  const [first] = people;
  const names =
    people.slice(0, MAX_NAMES).map((p) => displayName(p.name)).join("、") +
    (people.length > MAX_NAMES ? ` ほか${people.length - MAX_NAMES}人` : "");
  const ups = people.filter(isUp).length;
  const single = singleLine(first);

  return (
    <div className="library-met" role="status" onClick={onClose}>
      <div className="library-met__floor" aria-hidden />
      <div className={`library-met__cast${many ? " library-met__cast--many" : ""}`} aria-hidden>
        {people.slice(0, MAX_NAMES).map((p) => (
          <span key={p.id} className="library-met__walker">
            <Avatar publicKey={p.id} />
          </span>
        ))}
      </div>
      <div className="library-met__text">
        <p className="library-met__head">{many ? `${people.length}人とすれちがった!` : first.first ? "すれちがった!" : "また会った!"}</p>
        <div className="library-met__who">
          <span className="library-met__name">{many ? names : displayName(first.name)}</span>
          {!many && (
            <span className="library-met__genre" style={{ background: GENRE_COLORS[first.genre] }}>
              {GENRE_NAMES[first.genre]}
            </span>
          )}
        </div>
        <div className="library-met__star-line">
          {many ? (
            <span>{ups > 0 ? `★が上がった人 ${ups}人` : STAYS}</span>
          ) : (
            <>
              <span className="library-met__star">{single.star}</span>
              {single.rest && <span>{single.rest}</span>}
            </>
          )}
        </div>
        <p>
          毎秒 {formatRate(notice.per_sec_before)} → {formatRate(notice.per_sec)} 冊
        </p>
      </div>
    </div>
  );
}

/** ゲーム中にすれちがったことを、画面の上に帯で知らせる。親は position: relative */
export function MetBanner({ notice, onClose }: Props) {
  // 次の知らせに切りかわったら帯を作り直して、動きもタイマーも最初からにする
  const [run, setRun] = useState({ notice, id: 0 });
  if (run.notice !== notice) setRun({ notice, id: run.id + 1 });
  return <Banner key={run.id} notice={notice} onClose={onClose} />;
}
