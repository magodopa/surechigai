// 画面が使う窓口。Tauri の中では core.ts(本物)を、ブラウザで開いたときは mock.ts(偽物)を使う
import { isTauri } from "@tauri-apps/api/core";
import * as core from "./core";
import * as mock from "./mock";

export const api: typeof core = isTauri() ? core : mock;
export type { Delivery, HistoryItem, Profile, StartupError, Status } from "./core";

/** core の card.rs の上限と同じ値。入力欄の文字数表示に使う */
export const MAX_NAME_CHARS = 40;
export const MAX_MESSAGE_CHARS = 140;
