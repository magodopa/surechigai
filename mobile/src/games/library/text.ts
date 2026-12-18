// 名前と色、数・時間の書き方
import { displayName } from "../../format";
import type { Genre, Volume } from "./types";

const MAX_NAME = 8;

/** 長い名前は「7文字…」にする */
export const shortName = (name: string) => {
  const chars = [...displayName(name)];
  return chars.length > MAX_NAME ? `${chars.slice(0, MAX_NAME - 1).join("")}…` : chars.join("");
};

export const GENRES: Genre[] = ["literature", "science", "art", "law"];

export const GENRE_NAMES: Record<Genre, string> = {
  literature: "文学",
  science: "理工",
  art: "芸術",
  law: "法学",
};

export const GENRE_COLORS: Record<Genre, string> = {
  literature: "var(--pink)",
  science: "var(--blue)",
  art: "var(--yellow)",
  law: "var(--mint)",
};

/** core の series の番号と同じ並び。1つのジャンルに3つずつ */
export const SERIES_TITLES = [
  "波打ち際の手紙",
  "猫と郵便局",
  "雨の日の詩集",
  "星をはかる人",
  "数のかくれんぼ",
  "橋のつくりかた",
  "色の歳時記",
  "月夜の楽団",
  "窓辺のスケッチ",
  "やさしい約束",
  "町のきまりごと",
  "となりの裁判所",
];

export const VOLUMES_PER_SERIES = 5;

export const genreOf = (volume: Volume): Genre => GENRES[Math.floor(volume.series / 3)];

/** 単位は付けない。whole までは全部の桁を、そこからは「1.23e6」のように出す */
const formatUpTo = (n: number, whole: number) =>
  n < whole ? Math.floor(n).toLocaleString("ja-JP") : n.toExponential(2).replace("e+", "e");

/** しおり・値段・冊数 */
export const formatCount = (n: number) => formatUpTo(n, 1e6);

/** 調べた冊数と書庫の広さ。増えているのが見えるように、1億までは全部の桁を出す */
export const formatProgress = (n: number) => formatUpTo(n, 1e8);

/** 毎秒の冊数など、小さい数もある値。1未満は小数2桁、100未満は小数1桁まで */
export const formatRate = (n: number) => (n >= 100 ? formatCount(n) : String(Number(n.toFixed(n < 1 ? 2 : 1))));

/** 「5時間12分」「8分」 */
export const formatDuration = (secs: number) => {
  const minutes = Math.floor(secs / 60);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes}分`;
  return minutes % 60 === 0 ? `${hours}時間` : `${hours}時間${minutes % 60}分`;
};
