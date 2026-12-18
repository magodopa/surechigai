import { drawAvatar } from "../../avatar/draw";
import { type AvatarSettings, avatarFromKey } from "../../avatar/settings";

/** read は本を開く、hold は閉じた本を胸の前で持つ、carry は本を3冊まで積んで抱える */
export type Pose = "front" | "read" | "hold" | "carry";

export const PERSON_WIDTH = 32;
export const PERSON_HEIGHT = 48;
const CENTER = PERSON_WIDTH / 2;

/** 開いた本の右半分。左は左右を反転する。1 は本の色、P は紙、L は文字 */
const OPEN_BOOK = [".oooooo.", "oPPPPPPo", "oPLLLLPo", "oPPPPPPo", "oPLLLPPo", "oPPPPPPo", "o111111o", ".ooooooo"];
const CLOSED_BOOK = [
  "oooooooooooooo",
  "o1o1111111111o",
  "o1o11PPPPPP11o",
  "o1o11PPPPPP11o",
  "o1o1111111111o",
  "o1o1111111111o",
  "o1o1111111111o",
  "o1oooooooooooo",
  "o1PPPPPPPPPPPo",
  "oooooooooooooo",
];

/** アバターの絵の胸の前に、本と手を重ねる。books は下から順の本の色 */
export function drawPose(settings: AvatarSettings, pose: Pose, books: string[]) {
  const base = drawAvatar(settings);
  const palette: Record<string, string> = {
    ...base.palette,
    1: books[0],
    2: books[1],
    3: books[2],
    P: "var(--paper)",
    L: "#c9bfd9",
  };
  const grid = base.bitmap.map((row) => [...row]);
  /** side: 1 は絵の右、-1 は左。dx は中心からの距離 */
  const columnAt = (side: number, dx: number) => (side > 0 ? CENTER + dx : CENTER - 1 - dx);
  // 胴のいちばん下(手のある行)。draw.ts の頭16行・首1行・胴の行数から決まる
  const bottom = base.headTop + 16 + Math.ceil((13 + settings.height * 2) / 2);
  const drawHands = (half: number, low: number) => {
    for (const side of [1, -1]) {
      for (let y = low - 2; y <= low; y++) {
        grid[y][columnAt(side, half - 1)] = "s";
        grid[y][columnAt(side, half)] = "s";
        grid[y][columnAt(side, half + 1)] = "o";
      }
    }
  };

  if (pose === "read") {
    OPEN_BOOK.forEach((line, row) => {
      for (const side of [1, -1]) {
        [...line].forEach((ch, dx) => {
          if (ch !== ".") grid[bottom - 7 + row][columnAt(side, dx)] = ch;
        });
      }
    });
    drawHands(8, bottom - 1);
  }
  if (pose === "hold") {
    CLOSED_BOOK.forEach((line, row) => {
      [...line].forEach((ch, x) => {
        grid[bottom - 9 + row][CENTER - 7 + x] = ch;
      });
    });
    drawHands(7, bottom - 1);
  }
  if (pose === "carry") {
    const half = Math.max(8, settings.build + 5);
    books.forEach((_, n) => {
      const y = bottom - 4 * n;
      const slide = [0, 1, -1][n]; // 少しずらして積む
      const left = CENTER - half + slide;
      const right = CENTER + half + slide - 1;
      for (let x = left; x <= right; x++) {
        const side = x === left || x === right;
        const inside = side ? "o" : x >= right - 3 ? "P" : String(n + 1);
        grid[y][x] = "o";
        grid[y - 4][x] = "o";
        for (const row of [1, 2, 3]) grid[y - row][x] = inside;
      }
    });
    drawHands(half, bottom);
  }
  return { bitmap: grid.map((row) => row.join("")), palette };
}

/** img の中の SVG には styles.css の変数が届かないので、色の値に直す */
const colorValue = (color: string) =>
  color.startsWith("var(")
    ? getComputedStyle(document.documentElement).getPropertyValue(color.slice(4, -1)).trim()
    : color;

const MAX_IMAGES = 400;
const images = new Map<string, string>();

/** 1人を1枚の絵(data URL)にする。ドットごとに要素を作ると、大勢のときに重くなるため */
export function personImage(id: string, pose: Pose, books: string[]): string {
  const key = [id, pose, ...books].join();
  const known = images.get(key);
  if (known) return known;

  const { bitmap, palette } = drawPose(avatarFromKey(id), pose, books);
  const shapes = new Map<string, string>();
  bitmap.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let run = 1;
      while (row[x + run] === ch) run++;
      if (ch !== ".") shapes.set(ch, `${shapes.get(ch) ?? ""}M${x} ${y}h${run}v1h-${run}z`);
      x += run;
    }
  });
  const paths = [...shapes].map(([ch, d]) => `<path fill="${colorValue(palette[ch])}" d="${d}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PERSON_WIDTH} ${PERSON_HEIGHT}" shape-rendering="crispEdges">${paths}</svg>`;
  const src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  if (images.size >= MAX_IMAGES) images.clear(); // 人と本の色の組み合わせで増え続けないように
  images.set(key, src);
  return src;
}
