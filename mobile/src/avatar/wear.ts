/*
 * めがねと、かぶりもの(ヒジャブ・ターバン)。
 * ほかのかぶりもの(帽子など)はミニゲームのごほうびとして別に用意する予定なので、ここには入れない
 */

/** 右のレンズ。左はくり返して使う(左端が顔の内側)。"#" はふち、"n" は色つきのレンズ */
export const GLASSES: readonly { name: string; stamp: readonly string[] }[] = [
  { name: "まる", stamp: [".###.", "#...#", "#...#", ".###."] },
  { name: "しかく", stamp: ["#####", "#...#", "#...#", "#####"] },
  { name: "ほそながしかく", stamp: ["######", "#....#", "######"] },
  { name: "ハーフリム", stamp: ["######", "#....#", ".#..#."] },
  { name: "ボストン", stamp: [".####.", "#....#", "#....#", ".####."] },
  { name: "キャッツアイ", stamp: ["......#", "######.", "#....#.", ".####.."] },
  { name: "サングラス", stamp: ["######", "#nnnn#", ".####."] },
  { name: "まるサングラス", stamp: [".###.", "#nnn#", "#nnn#", ".###."] },
];

export const GLASSES_COLORS = ["#2B2233", "#7A4A2C", "#D9364A", "#3F6AE0", "#E0B020", "#9A96A0"];

export const HEADWEAR = ["ヒジャブ", "ターバン"] as const;

/** かぶりものの色。[色, 影の色] */
export const HEADWEAR_COLORS: readonly (readonly [string, string])[] = [
  ["#2B2233", "#1C1622"],
  ["#FFFFFF", "#DDD6EA"],
  ["#E8DCC4", "#CDBF9F"],
  ["#A0612E", "#7F4A20"],
  ["#FF6FB5", "#E04F95"],
  ["#D9364A", "#B02236"],
  ["#FF9F5A", "#E07F3A"],
  ["#4CC15A", "#33994A"],
  ["#4A7BFF", "#2F5CE0"],
  ["#9B6BFF", "#7A4FE0"],
];

export interface WearSettings {
  /** 0 はなし。GLASSES の番号 + 1 */
  glasses: number;
  glassesColor: number;
  /** 0 はなし。HEADWEAR の番号 + 1 */
  headwear: number;
  headwearColor: number;
}

interface Head {
  grid: string[][];
  top: number;
  center: number;
  face: readonly number[];
}

function brush(head: Head) {
  const widest = Math.max(...head.face);
  /** x は中心からの位置(左がマイナス)、i は頭のてっぺんからの行 */
  const put = (i: number, x: number, ch: string) => {
    const row = head.grid[head.top + i];
    if (row?.[head.center + x] !== undefined) row[head.center + x] = ch;
  };
  const pair = (i: number, x: number, ch: string) => (put(i, x, ch), put(i, -1 - x, ch));
  const half = (i: number) => head.face[Math.max(0, Math.min(i, head.face.length - 1))];
  return { widest, pair, half };
}

/** ヒジャブをかぶっているときは髪を描かない */
export const hidesHair = (s: WearSettings) => HEADWEAR[s.headwear - 1] === "ヒジャブ";

/** かぶりもの。顔のパーツと前髪のあとに重ねる */
export function drawHeadwear(head: Head, s: WearSettings) {
  const kind = HEADWEAR[s.headwear - 1];
  if (!kind) return;
  const { widest, pair, half } = brush(head);
  if (kind === "ヒジャブ") {
    // 顔のまわりを包み、肩までおおう。顔の部分だけあける
    for (let i = -2; i < head.face.length + 5; i++) {
      const below = i - head.face.length;
      const outer = i < 0 ? widest + 2 + i * 2 : below < 0 ? Math.max(half(i), widest - 1) + 2 : widest + 2 + Math.min(below, 2);
      const opening = i >= 3 && i < head.face.length ? half(i) - 1 : 0;
      for (let x = opening; x < outer; x++) pair(i, x, x === opening && opening ? "z" : "x");
    }
    return;
  }
  // ターバン: 頭の上に巻く。斜めの影でひだを見せる
  for (let i = -4; i < 4; i++) {
    const outer = i < 0 ? widest + 1 + Math.min(0, i + 2) * 2 : half(i) + 1;
    for (let x = 0; x < outer; x++) pair(i, x, (i + x) % 4 === 0 || i === 3 ? "z" : "x");
  }
}

/** めがね。いちばん手前に描く。eyeRow は目のいちばん上の行 */
export function drawGlasses(head: Head, s: WearSettings, eyeRow: number) {
  if (!s.glasses) return;
  const { pair, half } = brush(head);
  const stamp = GLASSES[s.glasses - 1].stamp;
  const row = eyeRow - 1;
  stamp.forEach((line, y) =>
    [...line].forEach((ch, x) => {
      if (ch !== ".") pair(row + y, 1 + x, ch === "#" ? "l" : ch);
    }),
  );
  // 鼻にかかる橋と、耳へのつる
  const mid = row + 1;
  pair(mid, 0, "l");
  for (let x = 1 + stamp[1].length; x < half(mid); x++) pair(mid, x, "l");
}
