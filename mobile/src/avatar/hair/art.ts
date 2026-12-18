/*
 * 髪をドット絵で1つずつ描くための仕組み。
 * 絵は「まる」の輪郭の頭に合わせて描き、ほかの輪郭では行ごとに左右の端をずらして合わせる。
 *
 * 絵の文字の意味:
 *   a: 髪 / b: 髪の影 / h: 髪のつや / o: 線(体より手前)
 *   A / B / H / O: 体より奥にある髪(背中に垂れる髪、結んだ髪の奥側)
 *   それ以外(. や s など): 塗らない。s は描くときの目安に顔の位置を書いたもの
 * 絵の幅は 28 文字で、14文字目と15文字目のあいだが顔の中心。
 */

/** 性別ごとにおまかせで出やすくする目安。選べる髪型は誰でも同じ */
export type Lean = "m" | "f" | "n";

export interface HairArt {
  name: string;
  lean: Lean;
  /** 絵の1行目が、頭のてっぺんから何行目か(頭より上はマイナス) */
  top: number;
  art: readonly string[];
}

export interface Head {
  grid: string[][];
  top: number;
  center: number;
  /** 輪郭。頭の行ごとの片側の幅 */
  face: readonly number[];
}

export const ART_WIDTH = 28;
const ART_CENTER = ART_WIDTH / 2;
/** 絵を描くときの頭(輪郭の「まる」) */
const REF_FACE = [4, 6, 7, 8, 8, 9, 9, 9, 9, 9, 9, 8, 8, 7, 6, 4];

/** 頭の i 行目の片側の幅。上下の行とならして、髪のふちに段ができにくくする */
function halfAt(face: readonly number[], i: number): number {
  if (i < 0) return face[0];
  if (i >= face.length) return Math.max(...face);
  return Math.max(...face.slice(Math.max(0, i - 1), i + 2));
}

const BACK: Record<string, string> = { A: "a", B: "b", H: "h", O: "o" };
const FRONT = new Set(["a", "b", "h", "o"]);

/** back は体より奥の層、そうでなければ頭より手前の層を描く */
export function drawHairArt(head: Head, hair: HairArt, flip: boolean, back: boolean) {
  hair.art.forEach((line, r) => {
    const i = hair.top + r;
    const row = head.grid[head.top + i];
    if (!row) return;
    // 顔の端から3列内側より外を、輪郭の差の分だけずらす(内側の前髪はそのまま)
    const shift = halfAt(head.face, i) - halfAt(REF_FACE, i);
    const keep = Math.max(0, halfAt(REF_FACE, i) - 3);
    for (const side of [1, -1]) {
      for (let t = 0; t < ART_CENTER + 3; t++) {
        const from = t < keep ? t : Math.max(keep, t - shift);
        const ch = line[side > 0 ? ART_CENTER + from : ART_CENTER - 1 - from];
        const paint = back ? BACK[ch] : FRONT.has(ch) ? ch : undefined;
        if (!paint) continue;
        const toRight = (side > 0) !== flip;
        const col = toRight ? head.center + t : head.center - 1 - t;
        if (row[col] !== undefined) row[col] = paint;
      }
    }
  });
}
