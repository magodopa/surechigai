import { EYE_COLORS, EYE_SHAPES, type EyeSettings } from "./eyes";
import { BROWS, MOUTH_COLORS, MOUTHS, NOSES, type FaceSettings } from "./face";
import { HAIR_COLORS, HAIR_STYLES } from "./hair";
import { BEARDS, MUSTACHES, type MarkSettings } from "./marks";
import { GLASSES, GLASSES_COLORS, HEADWEAR, HEADWEAR_COLORS, type WearSettings } from "./wear";

/**
 * アバターの設定。どのパーツを選んだかを番号で持つ。
 * カードの icon 欄にバイト列として入れて相手に届ける予定(先頭1バイトは形式の版)
 */
export interface AvatarSettings extends EyeSettings, FaceSettings, MarkSettings, WearSettings {
  /** 0: おとこ / 1: おんな / 2: えらばない。選べるパーツは変わらず、最初の見た目の傾向だけが変わる */
  gender: number;
  /** 身長。0(低い)〜6(高い) */
  height: number;
  /** 体型。0(細い)〜6(がっしり) */
  build: number;
  /** 肌の色。SKIN_TONES の番号 */
  skin: number;
  /** 輪郭。FACE_SHAPES の番号 */
  face: number;
  /** 髪型。HAIR_STYLES の番号 */
  hair: number;
  /** 髪の色。HAIR_COLORS の番号 */
  hairColor: number;
  /** 髪の左右を入れかえる。0: そのまま / 1: 入れかえる */
  hairFlip: number;
  /** 黒目の色。EYE_COLORS の番号 */
  eyeColor: number;
  /** 好きな色。服の色になる。FAVORITE_COLORS の番号 */
  color: number;
}

/** 各項目の選べる数。描画側の部品の数と合わせる */
export const CHOICES: Record<keyof AvatarSettings, number> = {
  gender: 3,
  height: 7,
  build: 7,
  skin: 10,
  face: 8,
  hair: HAIR_STYLES.length,
  hairColor: HAIR_COLORS.length,
  hairFlip: 2,
  eyes: EYE_SHAPES.length,
  eyeColor: EYE_COLORS.length,
  eyeSize: 3,
  eyeY: 5,
  eyeGap: 5,
  eyeTilt: 3,
  brows: BROWS.length,
  browColor: HAIR_COLORS.length,
  browSize: 3,
  browY: 5,
  browGap: 5,
  browTilt: 3,
  nose: NOSES.length,
  noseSize: 3,
  noseY: 5,
  mouth: MOUTHS.length,
  mouthColor: MOUTH_COLORS.length,
  mouthSize: 3,
  mouthY: 5,
  mole: 5,
  freckles: 2,
  blush: 3,
  wrinkles: 3,
  mustache: MUSTACHES.length + 1,
  beard: BEARDS.length + 1,
  glasses: GLASSES.length + 1,
  glassesColor: GLASSES_COLORS.length,
  headwear: HEADWEAR.length + 1,
  headwearColor: HEADWEAR_COLORS.length,
  color: 12,
};

const ORDER = Object.keys(CHOICES) as (keyof AvatarSettings)[];
const LEAN = ["m", "f"] as const;
/** 位置や大きさの調整。おまかせでは、ほとんどまんなかにする */
const ADJUST: (keyof AvatarSettings)[] = [
  ...(["eyeSize", "eyeY", "eyeGap", "eyeTilt", "browSize", "browY", "browGap", "browTilt"] as const),
  ...(["noseSize", "noseY", "mouthSize", "mouthY"] as const),
];

/*
 * おまかせで出やすくする目安。[番号, 重み] の重みが大きいほど出やすい。
 * 表にない番号は出ない(作る画面では選べる)。ふだん見かける組み合わせになるようにする
 */
type Weights = readonly (readonly [number, number])[];
/** くろ・こげ茶・茶が多め。金や赤はたまに、ピンクなどはごくまれ */
const HAIR_COLOR_WEIGHTS: Weights = [[0, 30], [1, 26], [2, 16], [3, 9], [4, 5], [5, 2], [6, 3], [7, 3], [8, 1], [9, 1], [10, 1], [11, 1]];
/** ウインク・ジトめ・てん・ほそめなど、表情がつよい目は出さない */
const EYE_WEIGHTS: Weights = [[1, 3], [2, 4], [3, 3], [4, 3], [5, 4], [6, 2], [8, 2], [11, 3], [12, 3], [16, 3], [17, 4], [18, 3]];
const EYE_COLOR_WEIGHTS: Weights = [[0, 6], [1, 6], [2, 3], [3, 1], [4, 1], [5, 1], [6, 1]];
const BROW_WEIGHTS: Weights = [[0, 6], [1, 3], [2, 2], [3, 3], [4, 2], [6, 2], [8, 2]];
const MOUTH_WEIGHTS: Weights = [[0, 6], [1, 3], [2, 3], [3, 1], [4, 2], [10, 1], [11, 2], [14, 4]];
const MOUTH_COLOR_WEIGHTS: Weights = [[0, 3], [1, 3], [2, 1]];
/** めがねはサングラス以外。ふちは黒か茶が多め */
const GLASSES_WEIGHTS: Weights = [[1, 3], [2, 3], [3, 2], [4, 2], [5, 3], [6, 1]];
const GLASSES_COLOR_WEIGHTS: Weights = [[0, 5], [1, 3], [2, 1], [3, 1], [4, 1], [5, 1]];
/** ひげは1種類だけ。[口ひげ, あごひげ, 重み] */
const FACIAL_HAIR: readonly (readonly [number, number, number])[] = [[0, 4, 4], [2, 0, 2], [2, 1, 2], [2, 2, 2], [0, 1, 1], [1, 5, 1]];

/** 眉は髪と同じ色。金・白など明るい髪で眉が消えないように、近い茶色にする */
const BROW_FOR_HAIR = [0, 1, 2, 3, 3, 3, 6, 7, 7, 1, 1, 1];

/**
 * 0 以上 1 未満の数を返す関数から、おまかせの設定を作る。髪型やひげは性別に合うものから選ぶ。
 * gender を渡すと、その性別のまま作る
 */
export function randomAvatar(random: () => number = Math.random, gender?: number): AvatarSettings {
  const roll = (n: number) => Math.floor(random() * n);
  const pick = (weights: Weights) => {
    let r = random() * weights.reduce((sum, [, w]) => sum + w, 0);
    for (const [value, w] of weights) if ((r -= w) < 0) return value;
    return weights[0][0];
  };
  const chance = (p: number) => random() < p;

  const s = Object.fromEntries(ORDER.map((k) => [k, roll(CHOICES[k])])) as unknown as AvatarSettings;
  if (gender !== undefined) s.gender = gender;
  for (const k of ADJUST) {
    const mid = (CHOICES[k] - 1) >> 1;
    s[k] = chance(0.7) ? mid : mid + (chance(0.5) ? 1 : -1);
  }
  s.height = 2 + roll(3);
  s.build = 2 + roll(3);
  s.hairColor = pick(HAIR_COLOR_WEIGHTS);
  s.browColor = BROW_FOR_HAIR[s.hairColor];
  s.hairFlip = roll(2);
  s.eyes = pick(EYE_WEIGHTS);
  s.eyeColor = pick(EYE_COLOR_WEIGHTS);
  s.brows = pick(BROW_WEIGHTS);
  s.nose = roll(5);
  s.mouth = pick(MOUTH_WEIGHTS);
  s.mouthColor = pick(MOUTH_COLOR_WEIGHTS);
  s.glasses = chance(0.15) ? pick(GLASSES_WEIGHTS) : 0;
  s.glassesColor = pick(GLASSES_COLOR_WEIGHTS);
  s.headwear = chance(0.04) ? 1 + roll(HEADWEAR.length) : 0;
  // 顔の特徴は、ついていない人がほとんど
  s.mole = chance(0.08) ? s.mole || 1 : 0;
  s.freckles = chance(0.08) ? 1 : 0;
  s.blush = chance(0.3) ? 1 + roll(2) : 0;
  s.wrinkles = 0;
  const beardChance = s.gender === 0 ? 0.2 : s.gender === 2 ? 0.05 : 0;
  [s.mustache, s.beard] = chance(beardChance) ? pickFacialHair(random) : [0, 0];

  const lean = LEAN[s.gender];
  const fits = HAIR_STYLES.flatMap((h, i) => (!lean || h.lean === lean || h.lean === "n" ? [i] : []));
  s.hair = fits[roll(fits.length)];
  return s;
}

function pickFacialHair(random: () => number): [number, number] {
  let r = random() * FACIAL_HAIR.reduce((sum, [, , w]) => sum + w, 0);
  for (const [m, b, w] of FACIAL_HAIR) if ((r -= w) < 0) return [m, b];
  return [0, 4];
}

/**
 * アバターを持っていない相手(古いカード、まだ作っていない人)用。
 * 公開鍵から、毎回同じ見た目を作る
 */
export function avatarFromKey(key: string): AvatarSettings {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return randomAvatar(() => {
    h = (h + 0x9e3779b9) | 0;
    // murmur3 の仕上げで、下位ビットの偏りをならす
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 2 ** 32;
  });
}
