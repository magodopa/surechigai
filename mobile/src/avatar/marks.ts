/*
 * 顔の特徴(ほくろ・そばかす・ほおの赤み・しわ)と、ひげ。
 * ひげの色は髪の色を使う
 */

export interface MarkSettings {
  /** 0: なし / 1: 左のほお / 2: 右の目の下 / 3: 口もと / 4: あご */
  mole: number;
  /** 0: なし / 1: あり */
  freckles: number;
  /** 0: なし / 1: うすいピンク / 2: あか */
  blush: number;
  /** 0: なし / 1: 目じり / 2: ほうれい線 */
  wrinkles: number;
  /** 口ひげ。0 はなし。MUSTACHES の番号 + 1 */
  mustache: number;
  /** あごひげ。0 はなし。BEARDS の番号 + 1 */
  beard: number;
}

/** 口ひげ。口のすぐ上の真ん中に置く。"#" は髪の色、"b" は髪の影の色 */
export const MUSTACHES: readonly { name: string; stamp: readonly string[] }[] = [
  { name: "ちょびひげ", stamp: ["##"] },
  { name: "ふつう", stamp: ["######"] },
  { name: "カイゼル", stamp: ["#......#", ".######."] },
  { name: "ふさふさ", stamp: [".####.", "######"] },
  { name: "たれ", stamp: ["######", "#....#"] },
  { name: "ぶしょう", stamp: ["b.b.b.b"] },
];
/** あごひげの種類 */
export const BEARDS = ["あご", "フル", "もみあげから", "ぶしょう", "やぎ", "たっぷり"] as const;

export const BLUSH_COLORS = ["#FFB3C1", "#FF7A8A"];

interface Head {
  grid: string[][];
  top: number;
  center: number;
  face: readonly number[];
}

function brush(head: Head) {
  /** x は中心からの位置(左がマイナス)、i は頭のてっぺんからの行 */
  const put = (i: number, x: number, ch: string) => {
    const row = head.grid[head.top + i];
    if (row?.[head.center + x] !== undefined) row[head.center + x] = ch;
  };
  const pair = (i: number, x: number, ch: string) => (put(i, x, ch), put(i, -1 - x, ch));
  const half = (i: number) => head.face[Math.min(i, head.face.length - 1)];
  return { put, pair, half };
}

/** 口より奥に描くもの(あごひげ)。口を描く前に呼ぶ */
export function drawBeard(head: Head, s: MarkSettings, mouthRow: number) {
  if (!s.beard) return;
  const { pair, half } = brush(head);
  const kind = BEARDS[s.beard - 1];
  const last = head.face.length - 1;
  if (kind === "あご" || kind === "やぎ") {
    const w = kind === "あご" ? 2 : 1;
    for (let i = mouthRow + 2; i <= last + (kind === "やぎ" ? 2 : 0); i++) for (let x = 0; x < w; x++) pair(i, x, "g");
    return;
  }
  const from = kind === "もみあげから" ? 6 : mouthRow - 2;
  for (let i = from; i <= last; i++)
    for (let x = 0; x < half(i); x++) {
      const edge = x >= half(i) - 2 || i >= last - 1;
      if (kind === "もみあげから" && !edge) continue;
      if (kind === "ぶしょう") { if ((i * 7 + x * 3) % 5 === 0) pair(i, x, "b"); }
      else pair(i, x, "g");
    }
  if (kind === "たっぷり") {
    for (let x = 0; x < half(last) - 2; x++) pair(last + 1, x, "g");
    for (let x = 0; x < 3; x++) pair(last + 2, x, "g");
  }
}

/** 口より手前に描くもの(口ひげ)と、肌の上の特徴 */
export function drawMarks(head: Head, s: MarkSettings, eyeRow: number, mouthRow: number) {
  const { put, pair, half } = brush(head);
  const cheek = eyeRow + 4;

  if (s.blush) for (const x of [0, 1]) pair(cheek, half(cheek) - 4 + x, "y");
  if (s.freckles)
    for (const [dy, dx] of [[0, 3], [1, 5], [0, 6], [1, 2]]) pair(cheek - 1 + dy, half(cheek) - 1 - dx, "f");
  if (s.wrinkles === 1) for (const dy of [0, 2]) pair(eyeRow + dy, half(eyeRow) - 1, "t");
  if (s.wrinkles === 2)
    for (let k = 0; k < 3; k++) pair(mouthRow - 2 + k, 3 + (k >> 1), "t");

  const molePlaces: [number, number][] = [[cheek + 1, -6], [eyeRow + 3, 4], [mouthRow + 1, 3], [head.face.length - 2, -2]];
  if (s.mole) put(...molePlaces[s.mole - 1], "e");

  if (s.mustache) {
    const stamp = MUSTACHES[s.mustache - 1].stamp;
    const left = -Math.floor(stamp[0].length / 2);
    stamp.forEach((line, y) =>
      [...line].forEach((ch, x) => {
        if (ch !== ".") put(mouthRow - stamp.length + y, left + x, ch === "#" ? "g" : ch);
      }),
    );
  }
}
