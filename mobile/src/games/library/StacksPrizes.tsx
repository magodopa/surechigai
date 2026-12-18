import "./StacksPrizes.css";
import type { CSSProperties } from "react";
import { GENRE_COLORS, genreOf, SERIES_TITLES } from "./text";
import type { Volume } from "./types";

export type Point = { x: number; y: number };

/** 飛んでいる掘り出し物。from は棚の本、top は浮かんで止まる所、to は台車(どれも中心の位置) */
export type Prize = { id: number; volume: Volume; from: Point; top: Point; to: Point };

export const prizeTitle = (volume: Volume) => `「${SERIES_TITLES[volume.series]}」${volume.volume}巻`;

/** 位置を CSS の変数 --name-x と --name-y にする */
export const pointVars = ({ x, y }: Point, name: string) => ({ [`--${name}-x`]: `${x}px`, [`--${name}-y`]: `${y}px` });

/** 掘り出し物の「浮かぶ→止まる→台車に入る」。動きを止める設定では、止まる所に出したままにする */
export function StacksPrizes({ prizes }: { prizes: Prize[] }) {
  return (
    <div className="library-stacks__prizes" aria-hidden="true">
      {prizes.map((p) => (
        <div
          key={p.id}
          className="library-stacks__prize"
          style={{ ...pointVars(p.from, "from"), ...pointVars(p.top, "top"), ...pointVars(p.to, "to") } as CSSProperties}
        >
          <div className="library-stacks__prize-tag">
            <div>掘り出し物!</div>
            <div className="library-stacks__prize-title">{prizeTitle(p.volume)}</div>
          </div>
          <div className="library-stacks__prize-book">
            <div style={{ background: GENRE_COLORS[genreOf(p.volume)] }} />
          </div>
        </div>
      ))}
    </div>
  );
}
