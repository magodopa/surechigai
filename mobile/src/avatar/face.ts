/*
 * 眉・鼻・口。小さなドット絵を、大きさ・位置・間隔・角度を変えて顔に押していく。
 * 文字の意味: "#" はパーツの色、"k" は口の中、"w" は歯、"u" は舌、"." は塗らない
 */

type Stamp = readonly string[];

/** 右の眉。左はくり返して使う(左端が顔の内側) */
export const BROWS: readonly { name: string; stamp: Stamp }[] = [
  { name: "ふつう", stamp: ["####"] },
  { name: "ほそみじかい", stamp: ["###"] },
  { name: "ふとい", stamp: ["####", "####"] },
  { name: "アーチ", stamp: [".##.", "#..#"] },
  { name: "やま", stamp: [".##..", "#..##"] },
  { name: "こまり", stamp: ["##..", "..##"] },
  { name: "きりっと", stamp: ["..##", "##.."] },
  { name: "まろ", stamp: ["##", "##"] },
  { name: "ふとみじかい", stamp: ["###", "###"] },
  { name: "ながい", stamp: ["######"] },
  { name: "ふさふさ", stamp: ["#.##.", "#####"] },
  { name: "なし", stamp: [] },
];

/** 鼻。真ん中に置く。"#" は肌の影の色 */
export const NOSES: readonly { name: string; stamp: Stamp }[] = [
  { name: "てん", stamp: ["##"] },
  { name: "あな", stamp: ["#..#"] },
  { name: "かぎ", stamp: [".#", "##"] },
  { name: "だんご", stamp: [".##.", "####"] },
  { name: "たかい", stamp: [".#", ".#", "##"] },
  { name: "まる", stamp: [".##.", "#..#"] },
  { name: "すっと", stamp: ["#", "#"] },
  { name: "なし", stamp: [] },
];

/** 口。真ん中に置く */
export const MOUTHS: readonly { name: string; stamp: Stamp }[] = [
  { name: "にっこり", stamp: ["#....#", ".####."] },
  { name: "まっすぐ", stamp: ["####"] },
  { name: "ちいさい", stamp: ["##"] },
  { name: "あける", stamp: ["######", "#kkkk#", ".####."] },
  { name: "はをみせる", stamp: ["######", "#wwww#", ".####."] },
  { name: "へのじ", stamp: [".####.", "#....#"] },
  { name: "おちょぼ", stamp: ["##", "##"] },
  { name: "おー", stamp: [".##.", "#kk#", ".##."] },
  { name: "ねこ", stamp: ["#.##.#", ".#..#."] },
  { name: "にやり", stamp: ["....#", "####."] },
  { name: "あつい", stamp: [".####.", "######", ".####."] },
  { name: "うすい", stamp: ["####", ".##."] },
  { name: "べー", stamp: ["####", ".uu.", ".uu."] },
  { name: "ぽかん", stamp: ["##", "kk"] },
  { name: "ほほえみ", stamp: ["#..#", ".##."] },
  { name: "きば", stamp: ["######", ".w..w."] },
];

/** 口の色。線だけの口もこの色で描く */
export const MOUTH_COLORS: readonly string[] = ["#7A3E3E", "#C4626A", "#D9364A", "#8A2B3A"];

export interface FaceSettings {
  brows: number;
  /** 眉の色。髪の色(HAIR_COLORS)の番号 */
  browColor: number;
  /** 0〜2。眉・鼻・口の大きさはどれも3段階 */
  browSize: number;
  /** 0(上)〜4(下)。位置はどれも5段階 */
  browY: number;
  /** 0(せまい)〜4(ひろい) */
  browGap: number;
  /** 0: さがり / 1: ふつう / 2: あがり */
  browTilt: number;
  nose: number;
  noseSize: number;
  noseY: number;
  mouth: number;
  mouthColor: number;
  mouthSize: number;
  mouthY: number;
}

interface Head {
  grid: string[][];
  top: number;
  center: number;
  face: readonly number[];
}

/** 横の大きさを変える。0: 真ん中の列を1つ抜く / 2: 真ん中の列を1つ増やす */
function resize(stamp: Stamp, size: number): Stamp {
  if (size === 1 || stamp.length === 0) return stamp;
  const mid = Math.floor(stamp[0].length / 2);
  if (size === 0) return stamp[0].length > 1 ? stamp.map((r) => r.slice(0, mid) + r.slice(mid + 1)) : stamp;
  return stamp.map((r) => r.slice(0, mid) + r[mid] + r.slice(mid));
}

/** stamp を押す。"#" は ink の文字で塗る。col は左端の列、tilt は外側の端をずらす行数 */
function press(head: Head, stamp: Stamp, row: number, col: number, ink: string, mirror = false, tilt = 0) {
  stamp.forEach((line, y) =>
    [...line].forEach((ch, x) => {
      if (ch === ".") return;
      const w = line.length;
      const dy = x === w - 1 && w > 1 ? -tilt : 0;
      const c = mirror ? head.center - 1 - (col - head.center) - x : col + x;
      const r = head.grid[head.top + row + y + dy];
      if (r?.[c] !== undefined) r[c] = ch === "#" ? ink : ch;
    }),
  );
}

/** 真ん中にそろえて押す */
function pressCenter(head: Head, stamp: Stamp, row: number, ink: string) {
  if (stamp.length) press(head, stamp, row, head.center - Math.floor(stamp[0].length / 2), ink);
}

/** 眉と鼻。eyeY は目の上下の位置で、眉は目からの距離で置く */
export function drawBrowsAndNose(head: Head, s: FaceSettings & { eyeY: number }) {
  const eyeRow = 5 + s.eyeY;
  const brow = resize(BROWS[s.brows].stamp, s.browSize);
  if (brow.length) {
    const row = Math.min(eyeRow - 5 + s.browY, eyeRow - 1 - brow.length); // 目にかからないように
    const room = (head.face[row] ?? 6) - brow[0].length - 1;
    const col = head.center + Math.max(0, Math.min(s.browGap, room));
    press(head, brow, row, col, "r", false, s.browTilt - 1);
    press(head, brow, row, col, "r", true, s.browTilt - 1);
  }
  pressCenter(head, resize(NOSES[s.nose].stamp, s.noseSize), 11 + s.noseY - 2, "t");
}

const mouthStamp = (s: FaceSettings) => resize(MOUTHS[s.mouth].stamp, s.mouthSize);

/** 口のいちばん上の行。あごからはみ出さないように抑える */
export const mouthRow = (head: Head, s: FaceSettings) =>
  Math.min(12 + s.mouthY - 2, head.face.length - mouthStamp(s).length);

export function drawMouth(head: Head, s: FaceSettings) {
  pressCenter(head, mouthStamp(s), mouthRow(head, s), "m");
}
