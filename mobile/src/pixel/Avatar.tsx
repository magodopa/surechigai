import { useMemo } from "react";
import { drawAvatar, type AvatarSprite } from "../avatar/draw";
import { avatarFromKey, type AvatarSettings } from "../avatar/settings";
import { Sprite } from "./Sprite";

interface Props {
  /** アバターの設定。なければ publicKey から仮の見た目を作る(相手の設定はまだ届かないため) */
  settings?: AvatarSettings;
  publicKey?: string;
  scale?: number;
  /** ゆらゆら動かす */
  bob?: boolean;
  /** 一部だけを出す。bust: 頭と肩(一覧などの狭いところ用) / face: 顔だけ(目や口の候補用) */
  crop?: "bust" | "face";
  className?: string;
}

/** 頭(16行)と首と肩 */
const BUST_ROWS = 22;
/** 頭より上(おだんご・ターバンなど)を何行まで入れるか */
const ABOVE_HEAD = 6;

/** 頭と肩だけを切り出す。頭より上に何かあればそこから、なければ頭の輪郭線から */
function bustOf(bitmap: readonly string[], headTop: number) {
  const firstDrawn = bitmap.findIndex((row) => /[^.]/.test(row));
  return bitmap.slice(Math.max(firstDrawn, headTop - ABOVE_HEAD), headTop + BUST_ROWS);
}

/** 顔だけを切り出す。目の上からあごひげの下まで、顔の幅より少し広く */
const faceOf = (bitmap: readonly string[], headTop: number) =>
  bitmap.slice(headTop + 2, headTop + 18).map((row) => row.slice(5, 27));

const cache = new Map<string, AvatarSprite>();

function spriteFor(key: string): AvatarSprite {
  let sprite = cache.get(key);
  if (!sprite) {
    sprite = drawAvatar(avatarFromKey(key));
    cache.set(key, sprite);
  }
  return sprite;
}

export function Avatar({ settings, publicKey = "", scale = 2, bob = false, crop, className = "" }: Props) {
  const { bitmap, palette, headTop } = useMemo(
    () => (settings ? drawAvatar(settings) : spriteFor(publicKey)),
    [settings, publicKey],
  );
  return (
    <Sprite
      bitmap={crop === "bust" ? bustOf(bitmap, headTop) : crop === "face" ? faceOf(bitmap, headTop) : bitmap}
      palette={palette}
      scale={scale}
      className={`avatar ${bob ? "avatar--bob" : ""} ${className}`}
    />
  );
}
