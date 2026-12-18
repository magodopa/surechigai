import { useCallback, useState } from "react";
import { avatarFromKey, CHOICES, type AvatarSettings } from "./settings";

/**
 * 自分のアバター。カードで相手に届ける仕組みができるまでは、この端末の中(localStorage)にだけ保存する
 */
const STORAGE_KEY = "surechigai.myAvatar";

/** まだ作っていないときに出す仮の見た目の鍵 */
export const MY_AVATAR_KEY = "me";

function load(): AvatarSettings | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!saved || typeof saved !== "object") return undefined;
    // 項目が足りない・範囲外のときは、仮の見た目で埋める(パーツを足したあとも読めるように)
    const fallback = avatarFromKey(MY_AVATAR_KEY);
    const keys = Object.keys(CHOICES) as (keyof AvatarSettings)[];
    return Object.fromEntries(
      keys.map((k) => {
        const v = saved[k];
        return [k, Number.isInteger(v) && v >= 0 && v < CHOICES[k] ? v : fallback[k]];
      }),
    ) as unknown as AvatarSettings;
  } catch {
    return undefined;
  }
}

/** [アバター, 保存する関数, 一度でも保存したか] */
export function useMyAvatar() {
  const [saved] = useState(load);
  const [avatar, setAvatar] = useState(() => saved ?? avatarFromKey(MY_AVATAR_KEY));
  const [made, setMade] = useState(saved !== undefined);
  const save = useCallback((next: AvatarSettings) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setAvatar(next);
    setMade(true);
  }, []);
  return [avatar, save, made] as const;
}
