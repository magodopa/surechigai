import { useEffect, useMemo, useState } from "react";
import type { HistoryItem } from "../api";
import { displayName, isToday, shortDate } from "../format";
import { Avatar } from "../pixel/Avatar";
import { Icon } from "../pixel/Icon";
import { CAMPUS, CAMPUS_PALETTE, CLOUD, CLOUD_PALETTE, FLOWER, FLOWER_PALETTE, TREE, TREE_PALETTE } from "../pixel/scene";
import { Sprite } from "../pixel/Sprite";
import { MY_AVATAR_KEY } from "../avatar/myAvatar";
import type { AvatarSettings } from "../avatar/settings";

/** 広場に出す最大人数。多すぎると重なって見えない */
const MAX_IN_PLAZA = 12;

interface Spot {
  x: number;
  y: number;
  flip: boolean;
}

const randomSpot = (prev?: Spot): Spot => {
  const x = 8 + Math.random() * 80;
  return { x, y: 8 + Math.random() * 62, flip: prev ? x < prev.x : Math.random() < 0.5 };
};

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Props {
  encounters: HistoryItem[];
  myAvatar: AvatarSettings;
  arrivalCount: number;
  onOpenGate: () => void;
  onSelect: (e: HistoryItem) => void;
}

export function PlazaScreen({ encounters, myAvatar, arrivalCount, onOpenGate, onSelect }: Props) {
  const visitors = encounters.slice(0, MAX_IN_PLAZA);
  // 顔ぶれが変わったときだけ作り直す(毎回作ると歩かせるタイマーが止まる)
  const keyList = [MY_AVATAR_KEY, ...visitors.map((v) => v.id)].join(",");
  const keys = useMemo(() => keyList.split(","), [keyList]);
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const todayCount = encounters.filter((e) => isToday(e.last_seen_secs)).length;

  // 新しく来た人に場所を割り当て、ときどき何人かを歩かせる
  useEffect(() => {
    setSpots((s) => Object.fromEntries(keys.map((k) => [k, s[k] ?? randomSpot()])));
    if (reduceMotion()) return;
    const timer = setInterval(() => {
      setSpots((s) =>
        Object.fromEntries(Object.entries(s).map(([k, spot]) => [k, Math.random() < 0.35 ? randomSpot(spot) : spot])),
      );
    }, 1800);
    return () => clearInterval(timer);
  }, [keys]);

  return (
    <section className="screen plaza" aria-label="広場">
      <div className="plaza__sky" aria-hidden>
        <Sprite bitmap={CLOUD} palette={CLOUD_PALETTE} scale={4} className="cloud cloud--1" />
        <Sprite bitmap={CLOUD} palette={CLOUD_PALETTE} scale={3} className="cloud cloud--2" />
        <Sprite bitmap={CAMPUS} palette={CAMPUS_PALETTE} className="campus" />
        <Sprite bitmap={TREE} palette={TREE_PALETTE} scale={4} className="tree tree--l" />
        <Sprite bitmap={TREE} palette={TREE_PALETTE} scale={4} className="tree tree--r" />
      </div>

      <header className="hud">
        <button
          className={`hud__chip hud__bell ${arrivalCount > 0 ? "is-calling" : ""}`}
          onClick={onOpenGate}
          disabled={arrivalCount === 0}
          aria-label={arrivalCount > 0 ? `新しく${arrivalCount}人きています。出迎える` : "新しい人はいません"}
        >
          <Icon name="bell" />
          {arrivalCount > 0 && <span className="hud__badge">{arrivalCount}</span>}
        </button>
        <div className="hud__today">
          <span>{shortDate()}</span>
          <strong>きょう {todayCount}人</strong>
        </div>
      </header>

      <div className="plaza__ground">
        <div aria-hidden>
          {[12, 30, 66, 84].map((x, i) => (
            <Sprite key={x} bitmap={FLOWER} palette={FLOWER_PALETTE} scale={4} className="flower" style={{ left: `${x}%`, top: `${20 + (i % 2) * 50}%` }} />
          ))}
        </div>
        {keys.map((k) => {
          const spot = spots[k];
          if (!spot) return null;
          const person = visitors.find((v) => v.id === k);
          const isMe = k === MY_AVATAR_KEY;
          return (
            <button
              key={k}
              className={`walker ${isMe ? "walker--me" : ""}`}
              style={{ left: `${spot.x}%`, top: `${spot.y}%`, zIndex: Math.round(spot.y), transform: `translate(-50%, -100%) scaleX(${spot.flip ? -1 : 1})` }}
              onClick={() => person && onSelect(person)}
              disabled={isMe}
              aria-label={isMe ? "じぶん" : displayName(person?.name ?? "")}
            >
              <Avatar settings={isMe ? myAvatar : undefined} publicKey={k} scale={2} bob />
            </button>
          );
        })}
      </div>

    </section>
  );
}
