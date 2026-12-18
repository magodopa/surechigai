// 手伝いの人の並べ方。見た目だけのもので、保存しない
import { useMemo, useRef } from "react";
import { bookColor } from "./shelf";
import type { Helper } from "./types";

/** ladder ははしごの上、front は棚の前、floor は床、row は棚の段の上 */
export type Place = "ladder" | "front" | "floor" | "row";

/**
 * x は、幅390pxの画面で絵の中心がくる位置。CSS で画面の幅に合わせる。
 * step は、はしごでは下から、床では奥から、棚の段では上から数えた番号
 */
type Spot = { place: Place; x: number; step: number; delaySecs: number };

/** books は、まだ何も受け取っていないときに持っている本の色 */
export type Person = Spot & { id: string; books: string[]; bubble: boolean };

/** scale はアバターの大きさ。more は絵に入りきらなかった人数 */
export type Crowd = { scale: 1 | 2; people: Person[]; more: number };

const spot = (place: Place, x: number, step = 0, delaySecs = 0): Spot => ({ place, x, step, delaySecs });

// どちらも、先頭がはしご。脚立がないときは、はしごを除いて使う
const BIG_SPOTS: Spot[][] = [
  [spot("ladder", 250)],
  [92, 308, 160].map((x) => spot("front", x)),
  [spot("floor", 72, 0), spot("floor", 130, 1, -1.7), spot("floor", 188, 0), spot("floor", 246, 1, -1.7)],
];
const SMALL_SPOTS: Spot[][] = [
  [1, 0, 2, 3, 4].map((step) => spot("ladder", 250, step, -1.3 * step)),
  [76, 292, 112, 328, 148, 364, 184].map((x) => spot("front", x)),
  [0, 3, 6, 1, 4, 2, 5].flatMap((col) =>
    [0, 1, 2].map((lane) => spot("floor", 40 + col * 33 + lane * 11, lane, -1.7 * lane)),
  ),
  // いちばん下の段は棚の前の人と重なるので使わない
  [44, 286, 134, 89, 328, 179, 224].flatMap((x, col) =>
    [2, 0, 3, 1].map((row) => spot("row", x + (row % 2) * 12, row, -0.7 * (col + row))),
  ),
];

/** それぞれの場所から1つずつ順番に取って並べる */
function inTurn(groups: Spot[][]): Spot[] {
  const longest = Math.max(...groups.map((group) => group.length));
  return Array.from({ length: longest }, (_, i) => groups.flatMap((group) => group[i] ?? [])).flat();
}

/** 全員が2倍の絵で入るなら2倍、入らなければ1倍で並べる */
export function placePeople(ids: string[], hasLadder: boolean): Crowd {
  const usable = (groups: Spot[][]) => inTurn(hasLadder ? groups : groups.slice(1));
  const big = usable(BIG_SPOTS);
  const scale = ids.length <= big.length ? 2 : 1;
  const spots = scale === 2 ? big : usable(SMALL_SPOTS);
  const people = ids.slice(0, spots.length).map((id, i) => {
    const { place } = spots[i];
    return {
      ...spots[i],
      id,
      books: place === "floor" ? Array.from({ length: i % 3 }, (_, n) => bookColor(n, i)) : [bookColor(i, 0)],
      bubble: scale === 2 && i < 2 && place !== "floor",
    };
  });
  return { scale, people, more: ids.length - people.length };
}

/**
 * 来ている人の席順を決め直す。残っている人の席はなるべく変えず、帰った人の席には、
 * 後ろの人か新しく来た人(here は新しい順なので、後ろから)が入る。変わりがなければ同じ配列を返す
 */
export function reseat(seats: string[], here: string[]): string[] {
  const staying = new Set(here);
  const seated = new Set(seats);
  const came = here.filter((id) => !seated.has(id)).reverse();
  if (came.length === 0 && seats.length === here.length) return seats;
  const movers = [...seats.slice(here.length).filter((id) => staying.has(id)), ...came];
  return here.flatMap((_, i) => (staying.has(seats[i]) ? seats[i] : movers.splice(0, 1)));
}

/** いま来ている人の並び。state は毎秒新しい参照で来るので、顔ぶれが変わったときだけ作り直す */
export function useCrowd(helpers: Helper[], hasLadder: boolean): Crowd {
  const seats = useRef<string[]>([]);
  seats.current = reseat(
    seats.current,
    helpers.filter((h) => h.leaves_in_secs !== null).map((h) => h.id),
  );
  const ids = seats.current;
  return useMemo(() => placePeople(ids, hasLadder), [ids, hasLadder]);
}
