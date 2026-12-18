import { FAVORITE_COLORS, FACE_SHAPES, SKIN_TONES } from "./draw";
import { HAIR_COLORS, HAIR_GROUPS, HAIR_STYLES } from "./hair";
import { EYE_COLORS, EYE_SHAPES } from "./eyes";
import { BROWS, MOUTH_COLORS, MOUTHS, NOSES } from "./face";
import { BEARDS, MUSTACHES } from "./marks";
import type { AvatarSettings } from "./settings";
import { GLASSES, GLASSES_COLORS, HEADWEAR, HEADWEAR_COLORS } from "./wear";

/*
 * アバターを作る画面のタブと、そこに並べる項目。
 * 画面はこの表のとおりに並べるだけなので、項目を足すときはここに書き足す
 */

type Key = keyof AvatarSettings;

/** 「なし」を0番にした名前の引き方 */
const withNone = (names: readonly string[]) => (i: number) => (i === 0 ? "なし" : names[i - 1]);
const nameOf = (list: readonly { name: string }[]) => (i: number) => list[i].name;

export type Field =
  /** 候補を、そのパーツにしたときのアバターで並べる。crop で頭と肩だけ・顔だけにする */
  | {
      kind: "pick";
      key: Key;
      label: string;
      count: number;
      crop?: "bust" | "face";
      /** 読み上げ用の名前 */
      names?: (i: number) => string;
      /** 数が多いときに、まとまりごとに分けて並べる */
      groups?: { names: readonly string[]; of: (i: number) => string };
    }
  /** 色見本を並べる */
  | { kind: "color"; key: Key; label: string; colors: readonly string[] }
  /** ＋−ボタンで変える */
  | { kind: "step"; key: Key; label: string; max: number }
  /** 文字の選択肢を並べる */
  | { kind: "choice"; key: Key; label: string; options: readonly string[] };

export interface MakerTab {
  id: string;
  label: string;
  fields: Field[];
}

export const MAKER_TABS: MakerTab[] = [
  {
    id: "body",
    label: "からだ",
    fields: [
      { kind: "choice", key: "gender", label: "せいべつ", options: ["おとこ", "おんな", "えらばない"] },
      { kind: "step", key: "height", label: "せのたかさ", max: 6 },
      { kind: "step", key: "build", label: "たいけい", max: 6 },
      { kind: "color", key: "skin", label: "はだのいろ", colors: SKIN_TONES.map(([c]) => c) },
      { kind: "color", key: "color", label: "すきな色", colors: FAVORITE_COLORS.map(([c]) => c) },
    ],
  },
  {
    id: "face",
    label: "かお",
    fields: [
      { kind: "pick", key: "face", label: "りんかく", count: FACE_SHAPES.length, crop: "bust" },
      { kind: "choice", key: "mole", label: "ほくろ", options: ["なし", "ほお", "目の下", "口もと", "あご"] },
      { kind: "choice", key: "freckles", label: "そばかす", options: ["なし", "あり"] },
      { kind: "choice", key: "blush", label: "ほお", options: ["なし", "ピンク", "あか"] },
      { kind: "choice", key: "wrinkles", label: "しわ", options: ["なし", "目じり", "ほうれい線"] },
    ],
  },
  {
    id: "hair",
    label: "かみ",
    fields: [
      {
        kind: "pick",
        key: "hair",
        label: "かみがた",
        count: HAIR_STYLES.length,
        crop: "bust",
        names: (i) => HAIR_STYLES[i].name,
        groups: { names: HAIR_GROUPS, of: (i) => HAIR_STYLES[i].group },
      },
      { kind: "color", key: "hairColor", label: "かみのいろ", colors: HAIR_COLORS.map(([c]) => c) },
      { kind: "choice", key: "hairFlip", label: "むき", options: ["そのまま", "はんてん"] },
    ],
  },
  {
    id: "eyes",
    label: "め",
    fields: [
      { kind: "pick", key: "eyes", label: "めのかたち", count: EYE_SHAPES.length, crop: "face", names: nameOf(EYE_SHAPES) },
      { kind: "color", key: "eyeColor", label: "めのいろ", colors: EYE_COLORS },
      { kind: "step", key: "eyeSize", label: "おおきさ", max: 2 },
      { kind: "step", key: "eyeY", label: "うえ・した", max: 4 },
      { kind: "step", key: "eyeGap", label: "あいだ", max: 4 },
      { kind: "step", key: "eyeTilt", label: "たれ目・つり目", max: 2 },
    ],
  },
  {
    id: "brows",
    label: "まゆ",
    fields: [
      { kind: "pick", key: "brows", label: "まゆのかたち", count: BROWS.length, crop: "face", names: nameOf(BROWS) },
      { kind: "color", key: "browColor", label: "まゆのいろ", colors: HAIR_COLORS.map(([c]) => c) },
      { kind: "step", key: "browSize", label: "おおきさ", max: 2 },
      { kind: "step", key: "browY", label: "うえ・した", max: 4 },
      { kind: "step", key: "browGap", label: "あいだ", max: 4 },
      { kind: "step", key: "browTilt", label: "さがり・あがり", max: 2 },
    ],
  },
  {
    id: "noseMouth",
    label: "はな・くち",
    fields: [
      { kind: "pick", key: "nose", label: "はな", count: NOSES.length, crop: "face", names: nameOf(NOSES) },
      { kind: "step", key: "noseSize", label: "はなのおおきさ", max: 2 },
      { kind: "step", key: "noseY", label: "はなのうえ・した", max: 4 },
      { kind: "pick", key: "mouth", label: "くち", count: MOUTHS.length, crop: "face", names: nameOf(MOUTHS) },
      { kind: "color", key: "mouthColor", label: "くちのいろ", colors: MOUTH_COLORS },
      { kind: "step", key: "mouthSize", label: "くちのおおきさ", max: 2 },
      { kind: "step", key: "mouthY", label: "くちのうえ・した", max: 4 },
    ],
  },
  {
    id: "beard",
    label: "ひげ",
    fields: [
      { kind: "pick", key: "mustache", label: "くちひげ", count: MUSTACHES.length + 1, crop: "face", names: withNone(MUSTACHES.map((m) => m.name)) },
      { kind: "pick", key: "beard", label: "あごひげ", count: BEARDS.length + 1, crop: "face", names: withNone(BEARDS) },
    ],
  },
  {
    id: "wear",
    label: "めがね・かぶりもの",
    fields: [
      { kind: "pick", key: "glasses", label: "めがね", count: GLASSES.length + 1, crop: "face", names: withNone(GLASSES.map((g) => g.name)) },
      { kind: "color", key: "glassesColor", label: "めがねのいろ", colors: GLASSES_COLORS },
      { kind: "pick", key: "headwear", label: "かぶりもの", count: HEADWEAR.length + 1, crop: "bust", names: withNone(HEADWEAR) },
      { kind: "color", key: "headwearColor", label: "かぶりもののいろ", colors: HEADWEAR_COLORS.map(([c]) => c) },
    ],
  },
];
