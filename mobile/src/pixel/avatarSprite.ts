import type { Bitmap, Palette } from "./Sprite";

/**
 * 公開鍵から、その人だけのドット絵キャラ(16x16)を作る。
 * 本物のアバター機能ができるまでの仮。同じ鍵からは必ず同じキャラになる
 */

const SIZE = 16;

/** 体の形。左右対称になるよう左半分(8列)だけ書き、右は鏡に映す */
const BODIES: string[][] = [
  // まる
  [
    "........",
    "........",
    ".....###",
    "...#####",
    "..######",
    "..######",
    ".#######",
    ".#######",
    ".#######",
    ".#######",
    ".#######",
    "..######",
    "..######",
    "...#####",
    "....##..",
    "........",
  ],
  // しずく
  [
    "........",
    ".......#",
    "......##",
    ".....###",
    "....####",
    "...#####",
    "..######",
    "..######",
    ".#######",
    ".#######",
    ".#######",
    ".#######",
    "..######",
    "...#####",
    "....##..",
    "........",
  ],
  // みみつき
  [
    "........",
    "..##....",
    "..###...",
    "..######",
    "..######",
    ".#######",
    ".#######",
    ".#######",
    ".#######",
    ".#######",
    ".#######",
    "..######",
    "..######",
    "...#####",
    "....##..",
    "........",
  ],
  // おもち
  [
    "........",
    "........",
    "........",
    "........",
    "....####",
    "..######",
    ".#######",
    ".#######",
    "########",
    "########",
    "########",
    "########",
    ".#######",
    "..######",
    "...##...",
    "........",
  ],
];

const BODY_COLORS = ["#FF8FC7", "#FFD23F", "#7ED957", "#5EC8FF", "#B48CFF", "#FF9F5A", "#4FE0C0", "#FF6B6B"];
const SHADE_COLORS = ["#E86BA8", "#E8B520", "#5DBB3A", "#3AA6E0", "#9168E8", "#E87F38", "#2EC0A0", "#E04848"];
const ACCENTS = ["#FF4F8B", "#FFB000", "#2FB05A", "#2F7DFF", "#8A4FFF", "#FF7A1A"];

export const INK = "#3A2A5C";

/** 顔の位置は体の形ごとに少しずらす(目の行) */
const EYE_ROW = [7, 8, 7, 9];

type Eyes = "dot" | "happy" | "sparkle";
const EYES: Eyes[] = ["dot", "happy", "sparkle"];
type Hat = "none" | "sprout" | "ribbon" | "antenna" | "crown";
const HATS: Hat[] = ["none", "sprout", "ribbon", "antenna", "crown", "none"];

/** 16進数の鍵を、決まった数列に変える */
function seeds(key: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < 8; i++) {
    let h = 2166136261 ^ i;
    for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    // 下位ビットの偏りをならす(murmur3 の仕上げ)
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    out.push(h >>> 0);
  }
  return out;
}

export interface AvatarSprite {
  bitmap: Bitmap;
  palette: Palette;
  color: string;
}

const cache = new Map<string, AvatarSprite>();

export function avatarFor(key: string): AvatarSprite {
  const hit = cache.get(key);
  if (hit) return hit;
  const [s0, s1, s2, s3, s4] = seeds(key);
  const bodyIndex = s0 % BODIES.length;
  const colorIndex = s1 % BODY_COLORS.length;
  const eyes = EYES[s2 % EYES.length];
  const hat = HATS[s3 % HATS.length];
  const accent = ACCENTS[s4 % ACCENTS.length];

  const half = BODIES[bodyIndex];
  const grid: string[][] = half.map((row) => [...row, ...[...row].reverse()]);
  const isBody = (x: number, y: number) => grid[y]?.[x] === "#";

  // 体の下3分の1に影を入れる
  const bottom = Math.max(...grid.flatMap((row, y) => (row.includes("#") ? [y] : [])));
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) if (isBody(x, y) && y >= bottom - 2 && !isBody(x, y + 2)) grid[y][x] = "s";

  // ハイライト
  const top = grid.findIndex((row) => row.includes("#"));
  const hx = grid[top + 1].indexOf("#") + 1;
  if (isBody(hx, top + 1)) grid[top + 1][hx] = "w";

  // 顔
  const ey = EYE_ROW[bodyIndex];
  const put = (x: number, y: number, c: string) => {
    if (grid[y]?.[x] && grid[y][x] !== ".") grid[y][x] = c;
  };
  for (const x of [5, 10]) {
    if (eyes === "dot") {
      put(x, ey, "e");
      put(x, ey + 1, "e");
    } else if (eyes === "happy") {
      put(x - 1, ey + 1, "e");
      put(x, ey, "e");
      put(x + 1, ey + 1, "e");
    } else {
      put(x, ey, "e");
      put(x, ey + 1, "e");
      put(x + 1, ey, "w");
    }
  }
  put(7, ey + 2, "e");
  put(8, ey + 2, "e");
  put(3, ey + 2, "c");
  put(4, ey + 2, "c");
  put(11, ey + 2, "c");
  put(12, ey + 2, "c");

  // 輪郭: 体のすぐ外側を濃い色で囲む
  const out = grid.map((row) => [...row]);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      if (grid[y][x] === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy]?.[x + dx] && grid[y + dy][x + dx] !== "."))
        out[y][x] = "o";

  // 頭のかざり
  const t = out.findIndex((row) => row.includes("o"));
  const hatPixels: Record<Hat, [number, number, string][]> = {
    none: [],
    sprout: [[8, t - 1, "g"], [8, t - 2, "g"], [7, t - 3, "g"], [9, t - 3, "g"], [6, t - 3, "g"], [10, t - 3, "g"]],
    ribbon: [[9, t, "a"], [10, t - 1, "a"], [11, t - 1, "a"], [10, t, "o"], [12, t, "a"], [11, t, "a"]],
    antenna: [[8, t - 1, "o"], [8, t - 2, "o"], [8, t - 3, "a"], [7, t - 3, "a"], [8, t - 4, "a"], [7, t - 4, "a"]],
    crown: [[5, t - 1, "y"], [6, t - 1, "y"], [7, t - 1, "y"], [8, t - 1, "y"], [9, t - 1, "y"], [10, t - 1, "y"], [5, t - 2, "y"], [7, t - 2, "y"], [8, t - 2, "y"], [10, t - 2, "y"]],
  };
  for (const [x, y, c] of hatPixels[hat]) if (y >= 0 && out[y][x] === ".") out[y][x] = c;

  const sprite: AvatarSprite = {
    bitmap: out.map((row) => row.join("")),
    palette: {
      "#": BODY_COLORS[colorIndex],
      s: SHADE_COLORS[colorIndex],
      w: "#FFFFFF",
      e: INK,
      o: INK,
      c: "#FF5C8A",
      a: accent,
      g: "#3FB54A",
      y: "#FFC800",
    },
    color: BODY_COLORS[colorIndex],
  };
  cache.set(key, sprite);
  return sprite;
}
