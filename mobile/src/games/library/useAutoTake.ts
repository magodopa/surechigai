import { useEffect, useMemo, useRef } from "react";
import { GENRE_COLORS, shortName } from "./text";
import type { LibraryState } from "./types";

const TURN_MS = 500;

/** 自動で調べるもの1つ。手伝いの人か、ブックトラックか、仕分け機 */
export type Taker = { key: string; name: string; color: string; perSec: number };

function takersOf(state: LibraryState): Taker[] {
  const takers: Taker[] = state.helpers
    .filter((h) => h.leaves_in_secs !== null)
    .map((h) => ({ key: h.id, name: shortName(h.name), color: GENRE_COLORS[h.genre], perSec: h.per_sec }));
  if (state.trucks_per_sec > 0) {
    takers.push({ key: "truck", name: "ブックトラック", color: "var(--yellow)", perSec: state.trucks_per_sec });
  }
  if (state.sorters_per_sec > 0) {
    takers.push({ key: "sorter", name: "仕分け機", color: "var(--orange)", perSec: state.sorters_per_sec });
  }
  return takers;
}

/**
 * 0.5秒ごとに、手伝いの人・ブックトラック・仕分け機が1つずつ順番に回ってくる。
 * onTurn には、その番のものと、1周の間に調べた冊数(速さ × 0.5秒 × 順番に取るものの数)を渡す。
 * 動きを減らす設定では回さない
 */
export function useAutoTake(state: LibraryState, onTurn: (taker: Taker, books: number) => void) {
  const takers = useMemo(() => takersOf(state), [state.helpers, state.trucks_per_sec, state.sorters_per_sec]);
  const latest = useRef({ takers, onTurn, paused: state.found });
  latest.current = { takers, onTurn, paused: state.found };

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let turn = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const step = () => {
      const { takers, onTurn, paused } = latest.current;
      if (paused || takers.length === 0) return;
      const taker = takers[turn++ % takers.length];
      onTurn(taker, taker.perSec * takers.length * (TURN_MS / 1000));
    };
    const sync = () => {
      clearInterval(timer);
      timer = motion.matches ? undefined : setInterval(step, TURN_MS);
    };
    sync();
    motion.addEventListener("change", sync);
    return () => {
      clearInterval(timer);
      motion.removeEventListener("change", sync);
    };
  }, []);
}
