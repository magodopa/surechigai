/*
 * 目。形は「種類・幅・高さ・まつげなど」の組み合わせで決める。
 * 大きさ・上下の位置・間隔・角度はあとから調整できる
 */

/** dot: 黒目だけ / open: 白目あり / almond: 角を落とす / line: 細い線 / arc: にっこり / dark: 白目なし */
type Kind = "dot" | "open" | "almond" | "line" | "arc" | "dark";

interface EyeShape {
  name: string;
  kind: Kind;
  w: number;
  h: number;
  /** 外側にまつげ */
  lash?: boolean;
  /** 下まつげ */
  lower?: boolean;
  /** 二重の線 */
  crease?: boolean;
  /** まぶたが重い(上に影) */
  lid?: boolean;
  /** 黒目のつやを2つにする */
  sparkle?: boolean;
  /** 左目だけ閉じる */
  wink?: boolean;
}

const eye = (name: string, kind: Kind, w: number, h: number, more: Partial<EyeShape> = {}): EyeShape => ({
  name,
  kind,
  w,
  h,
  ...more,
});

export const EYE_SHAPES: readonly EyeShape[] = [
  eye("てん", "dot", 1, 2),
  eye("つぶら", "dot", 2, 2),
  eye("まる", "open", 3, 3),
  eye("おおきいまる", "open", 4, 4),
  eye("たまご", "open", 3, 4),
  eye("アーモンド", "almond", 5, 3),
  eye("きれなが", "almond", 6, 2),
  eye("ほそめ", "line", 4, 1),
  eye("にっこり", "arc", 4, 2),
  eye("ねむそう", "open", 4, 3, { lid: true }),
  eye("ジトめ", "almond", 4, 2, { lid: true }),
  eye("まつげ", "open", 4, 3, { lash: true }),
  eye("まつげアーモンド", "almond", 5, 3, { lash: true }),
  eye("下まつげ", "open", 4, 3, { lower: true }),
  eye("キラキラ", "open", 4, 4, { sparkle: true }),
  eye("キラキラまつげ", "open", 4, 4, { sparkle: true, lash: true }),
  eye("ひとえ", "almond", 5, 2),
  eye("ふたえ", "open", 4, 3, { crease: true }),
  eye("くろめがち", "dark", 3, 3),
  eye("ウインク", "open", 4, 3, { wink: true }),
];

/** 黒目の色 */
export const EYE_COLORS: readonly string[] = [
  "#2B2233", // くろ
  "#5C3A28", // こげ茶
  "#8A5A36", // 茶
  "#8C7A3A", // ヘーゼル
  "#3E8F5A", // みどり
  "#3F7FD9", // あお
  "#7C8494", // グレー
  "#7A4FE0", // むらさき
];

export interface EyeSettings {
  eyes: number;
  /** 0: 小さい / 1: ふつう / 2: 大きい */
  eyeSize: number;
  /** 0(上)〜4(下) */
  eyeY: number;
  /** 0(せまい)〜4(ひろい) */
  eyeGap: number;
  /** 0: たれ目 / 1: ふつう / 2: つり目 */
  eyeTilt: number;
}

interface Face {
  grid: string[][];
  top: number;
  center: number;
  face: readonly number[];
}

/** 右目を描く。左目は鏡に映して描く。x は目の内側の端からの位置 */
export function drawEyes(head: Face, s: EyeSettings) {
  const shape = EYE_SHAPES[s.eyes];
  const w = Math.max(1, shape.w + s.eyeSize - 1);
  const h = Math.max(1, shape.h + (s.eyeSize === 2 ? 1 : 0) - (s.eyeSize === 0 && shape.h > 2 ? 1 : 0));
  const y0 = head.top + 5 + s.eyeY;
  // 顔からはみ出さないように、間隔を顔の幅で抑える
  const room = (head.face[y0 - head.top] ?? 6) - w - 1;
  const inner = Math.max(1, Math.min(1 + s.eyeGap, room));
  const tilt = s.eyeTilt - 1;

  const put = (x: number, y: number, ch: string, mirror: boolean) => {
    const dy = x >= w - (w >= 5 ? 2 : 1) ? -tilt : 0; // 外側の端を上げ下げする
    const col = mirror ? head.center - 1 - inner - x : head.center + inner + x;
    const row = head.grid[y0 + y + dy];
    if (row?.[col] !== undefined) row[col] = ch;
  };

  const one = (mirror: boolean, kind: Kind) => {
    const p = (x: number, y: number, ch: string) => put(x, y, ch, mirror);
    if (kind === "dot") {
      for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) p(x, y, "o");
      return;
    }
    if (kind === "line") {
      for (let x = 0; x < w; x++) p(x, 1, "o");
      return;
    }
    if (kind === "arc") {
      for (let x = 1; x < w - 1; x++) p(x, 0, "o");
      p(0, 1, "o");
      p(w - 1, 1, "o");
      return;
    }
    // 白目と黒目。いちばん上の行はまぶたの線
    const iw = w >= 4 ? 2 : 1;
    const ix = Math.floor((w - iw) / 2);
    for (let x = 0; x < w; x++)
      for (let y = 0; y < Math.max(h, 2); y++) {
        const corner = kind === "almond" && (x === 0 || x === w - 1) && y !== 1;
        if (corner) continue;
        const iris = kind === "dark" || (x >= ix && x < ix + iw);
        p(x, y, y === 0 ? "o" : iris ? "i" : "w");
      }
    if (kind === "dark" || shape.sparkle) p(ix, 1, "w"); // つや(小さい目では白目とつながるので入れない)
    if (shape.sparkle) p(ix + iw - 1, h - 1, "w");
    if (shape.lash) p(w, -1, "o"), p(w, 0, "o");
    if (shape.lower) p(w - 1, h, "o"), p(1, h, "o");
    if (shape.crease) for (let x = 1; x < w; x++) p(x, -2, "t");
    if (shape.lid) for (let x = 0; x < w; x++) p(x, -1, "t");
  };

  one(false, shape.kind);
  one(true, shape.wink ? "arc" : shape.kind);
}
