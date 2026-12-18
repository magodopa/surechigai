import { drawHairArt, type HairArt, type Head } from "./art";
import { BOB_HAIRS } from "./bob";
import { LONG_HAIRS } from "./long";
import { MEDIUM_HAIRS } from "./medium";
import { SHORT_HAIRS } from "./short";
import { TEXTURED_HAIRS } from "./textured";
import { TIED_HAIRS } from "./tied";

/*
 * 髪型。1つずつ手で描いたドット絵を、まとまりごとのファイルに置いている。
 * 足すときは、まとまりのファイルに絵を1つ足せばよい
 */

/** 作る画面で髪型を分けて並べるときのまとまり。選べる髪型は誰でも同じ */
export const HAIR_GROUPS = ["みじかい", "ふつう", "ボブ", "ロング", "むすぶ", "くせ毛・あみ"] as const;
type Group = (typeof HAIR_GROUPS)[number];

export interface HairStyle extends HairArt {
  group: Group;
}

const inGroup = (group: Group, hairs: readonly HairArt[]) => hairs.map((h) => ({ ...h, group }));

export const HAIR_STYLES: readonly HairStyle[] = [
  ...inGroup("みじかい", SHORT_HAIRS),
  ...inGroup("ふつう", MEDIUM_HAIRS),
  ...inGroup("ボブ", BOB_HAIRS),
  ...inGroup("ロング", LONG_HAIRS),
  ...inGroup("むすぶ", TIED_HAIRS),
  ...inGroup("くせ毛・あみ", TEXTURED_HAIRS),
];

/** 髪の色。[色, 影の色, つやの色] */
export const HAIR_COLORS: readonly (readonly [string, string, string])[] = [
  ["#3E3550", "#272033", "#6E6088"], // くろ
  ["#4A2F23", "#36211A", "#6B4636"], // こげ茶
  ["#7A4A2C", "#5C3720", "#A0673F"], // 茶
  ["#A8703F", "#875A31", "#C99260"], // 明るい茶
  ["#E8C25A", "#C9A23E", "#F7DE8F"], // 金
  ["#F2E3B0", "#D6C48E", "#FFF6D8"], // プラチナ
  ["#B8432E", "#923322", "#DA6A50"], // 赤
  ["#9A96A0", "#7C7884", "#C2BEC8"], // グレー
  ["#EDEAF2", "#CFCAD8", "#FFFFFF"], // しろ
  ["#FF8FC7", "#E06BA8", "#FFB8DE"], // ピンク
  ["#5E8CFF", "#3F6AE0", "#93B4FF"], // あお
  ["#9B6BFF", "#7A4FE0", "#BE9EFF"], // むらさき
];

/** 頭や体より奥にある髪。背中に垂れる髪や、結んだ髪の奥側 */
export function drawHairBack(head: Head, styleIndex: number, flip: boolean) {
  drawHairArt(head, HAIR_STYLES[styleIndex], flip, true);
}

/** 頭にかぶさる髪。頭と顔を描いたあとに重ねる */
export function drawHairFront(head: Head, styleIndex: number, flip: boolean) {
  drawHairArt(head, HAIR_STYLES[styleIndex], flip, false);
}
