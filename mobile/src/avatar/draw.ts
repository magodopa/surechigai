import { INK, type Bitmap, type Palette } from "../pixel/Sprite";
import { EYE_COLORS, drawEyes } from "./eyes";
import { MOUTH_COLORS, drawBrowsAndNose, drawMouth, mouthRow } from "./face";
import { BLUSH_COLORS, drawBeard, drawMarks } from "./marks";
import { HAIR_COLORS, drawHairBack, drawHairFront } from "./hair";
import { GLASSES_COLORS, HEADWEAR_COLORS, drawGlasses, drawHeadwear, hidesHair } from "./wear";
import type { AvatarSettings } from "./settings";

/*
 * アバターを 32x48 のドット絵に組み立てる。3頭身。
 * 絵はまだ仮。パーツごとに表にしてあるので、形や色は表を差し替えれば変わる
 */

const WIDTH = 32;
const HEIGHT = 48;
/** 左右対称に描くときの中心。15列目と16列目の間 */
const CENTER = 16;
const HEAD_ROWS = 16;

/** 輪郭。頭の上から1行ずつ、中心から片側の幅 */
export const FACE_SHAPES: readonly (readonly number[])[] = [
  [4, 6, 7, 8, 8, 9, 9, 9, 9, 9, 9, 8, 8, 7, 6, 4], // まる
  [4, 6, 7, 7, 8, 8, 8, 8, 8, 8, 8, 7, 7, 6, 5, 3], // たまご
  [3, 5, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 6, 6, 5, 3], // ほそなが
  [6, 8, 8, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 8, 8, 6], // しかく
  [5, 7, 8, 8, 8, 8, 8, 8, 9, 9, 9, 9, 8, 8, 7, 5], // えらがはる
  [5, 7, 8, 9, 9, 9, 9, 9, 8, 8, 7, 7, 6, 5, 4, 3], // あごがほそい
  [3, 5, 6, 7, 8, 9, 9, 9, 9, 8, 8, 7, 6, 5, 4, 3], // ひしがた
  [4, 7, 8, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 8, 7, 5], // ふっくら
];

/** 肌の色。明るい順。[色, 影の色] */
export const SKIN_TONES: readonly (readonly [string, string])[] = [
  ["#FFE6D5", "#F2C9B0"],
  ["#FBD5B8", "#EBB896"],
  ["#F5C6A0", "#E0A87F"],
  ["#EDB98A", "#D69B6B"],
  ["#DFA36F", "#C4865A"],
  ["#C98B5A", "#AD7046"],
  ["#B0744A", "#93593A"],
  ["#8D5A3A", "#73452C"],
  ["#6E4530", "#563424"],
  ["#4E3226", "#3B251C"],
];

/** 好きな色。服の色になる。[色, 影の色] */
export const FAVORITE_COLORS: readonly (readonly [string, string])[] = [
  ["#FF5C5C", "#D94444"],
  ["#FF9F5A", "#E07F3A"],
  ["#FFD23F", "#E0B020"],
  ["#A8E05F", "#86C040"],
  ["#4CC15A", "#33994A"],
  ["#4FE0C0", "#2EC0A0"],
  ["#5EC8FF", "#3AA6E0"],
  ["#4A7BFF", "#2F5CE0"],
  ["#9B6BFF", "#7A4FE0"],
  ["#FF6FB5", "#E04F95"],
  ["#A0612E", "#7F4A20"],
  ["#FFFFFF", "#DDD6EA"],
];

const PANTS = ["#4A4E8C", "#3A3D73"];

export interface AvatarSprite {
  bitmap: Bitmap;
  palette: Palette;
  /** 頭のてっぺんの行。顔だけ切り出すときに使う */
  headTop: number;
}

export function drawAvatar(s: AvatarSettings): AvatarSprite {
  const grid = Array.from({ length: HEIGHT }, () => Array<string>(WIDTH).fill("."));
  /** y 行目に、中心から片側 half の幅で ch を塗る */
  const span = (y: number, half: number, ch: string) => {
    for (let x = CENTER - half; x < CENTER + half; x++) grid[y][x] = ch;
  };
  /** 左右対称の2か所に塗る。dx は中心からの距離(0 で中心のすぐ右) */
  const pair = (y: number, dx: number, ch: string) => {
    grid[y][CENTER + dx] = ch;
    grid[y][CENTER - 1 - dx] = ch;
  };

  // 背が高いほど胴と脚が長くなる。頭の大きさは同じ
  const bodyRows = 13 + s.height * 2; // 頭の上に、おだんごやふくらんだ髪(最大5行)と輪郭線を入れる余白を残す
  const top = HEIGHT - (HEAD_ROWS + 1 + bodyRows);

  // 奥から順に重ねる: 背中側の髪 → 体 → 頭 → 前の髪 → 顔
  const head = { grid, top, center: CENTER, face: FACE_SHAPES[s.face] };
  if (!hidesHair(s)) drawHairBack(head, s.hair, s.hairFlip === 1);

  // 胴と腕。体型で胴の幅が変わる。腕は胴と1列あけて描く(あいだは輪郭線になる)
  const torsoTop = top + HEAD_ROWS + 1;
  const torsoRows = Math.ceil(bodyRows / 2);
  const torsoHalf = 4 + s.build;
  for (let i = 0; i < torsoRows; i++) {
    const y = torsoTop + i;
    span(y, torsoHalf, i === torsoRows - 1 ? "d" : "c");
    if (i < 2) continue; // 肩
    const arm = i >= torsoRows - 2 ? "s" : "c"; // 下の2行は手
    pair(y, torsoHalf, "o"); // 背中の髪が見えていても、腕と胴を分ける
    pair(y, torsoHalf + 1, arm);
    pair(y, torsoHalf + 2, arm);
  }

  // 脚。真ん中を2列あけて2本にする。いちばん下は靴
  const legHalf = Math.max(4, torsoHalf - 1);
  for (let y = torsoTop + torsoRows; y < HEIGHT; y++) {
    span(y, legHalf, y >= HEIGHT - 2 ? "o" : "p");
    grid[y][CENTER - legHalf] = y >= HEIGHT - 2 ? "o" : "q"; // 外側に影
    grid[y][CENTER - 1] = ".";
    grid[y][CENTER] = ".";
  }

  // 頭と首
  head.face.forEach((half, i) => span(top + i, half, "s"));
  span(top + HEAD_ROWS, 2, "t");
  // 顔のパーツは前髪より先に描く(前髪が長いと目にかかる)
  drawEyes(head, s);
  drawBrowsAndNose(head, s);
  const mouth = mouthRow(head, s);
  drawBeard(head, s, mouth);
  drawMouth(head, s);
  drawMarks(head, s, 5 + s.eyeY, mouth);
  if (!hidesHair(s)) drawHairFront(head, s.hair, s.hairFlip === 1);
  drawHeadwear(head, s);
  drawGlasses(head, s, 5 + s.eyeY);

  // 輪郭線: 体のすぐ外側を濃い色で囲む
  const isBody = (x: number, y: number) => (grid[y]?.[x] ?? ".") !== ".";
  const out = grid.map((row, y) =>
    row.map((ch, x) =>
      ch === "." && (isBody(x - 1, y) || isBody(x + 1, y) || isBody(x, y - 1) || isBody(x, y + 1)) ? "o" : ch,
    ),
  );

  const [skin, skinShade] = SKIN_TONES[s.skin];
  const [cloth, clothShade] = FAVORITE_COLORS[s.color];
  const [hair, hairShade, hairShine] = HAIR_COLORS[s.hairColor];
  return {
    bitmap: out.map((row) => row.join("")),
    palette: {
      o: INK, s: skin, t: skinShade, c: cloth, d: clothShade, p: PANTS[0], q: PANTS[1], a: hair, b: hairShade, h: hairShine, i: EYE_COLORS[s.eyeColor],
      w: "#FFFFFF",
      r: HAIR_COLORS[s.browColor][0],
      m: MOUTH_COLORS[s.mouthColor],
      k: "#5A1E2A",
      u: "#FF8FA3",
      g: hair,
      l: GLASSES_COLORS[s.glassesColor],
      n: "#3A3550",
      x: HEADWEAR_COLORS[s.headwearColor][0],
      z: HEADWEAR_COLORS[s.headwearColor][1],
      y: BLUSH_COLORS[Math.max(0, s.blush - 1)],
      f: skinShade,
      e: "#4A2A20",
    },
    headTop: top,
  };
}
