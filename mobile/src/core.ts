// Tauri のコマンドを呼ぶのはこのファイルだけ。画面を替えるときはここを差し替える
import { invoke } from "@tauri-apps/api/core";

export type Profile = { name: string; message: string };

export type HistoryItem = {
  id: string;
  name: string;
  message: string;
  last_seen_secs: number;
  count: number;
};

export type Delivery = {
  id: number;
  /** 届けてくれた相手。HistoryItem の id と同じ */
  from_id: string;
  /** 履歴にいなければ空 */
  from_name: string;
  ingredient: string;
  received_at_secs: number;
};

/** enabled は保存してある設定。reason は ON なのに交換が動いていない理由 */
export type Status = { enabled: boolean; reason: string | null };

/** key_unreadable は署名鍵が読めないせいで開けないこと。鍵を作り直せば開ける */
export type StartupError = { message: string; key_unreadable: boolean };

export const getStartupError = () => invoke<StartupError | null>("get_startup_error");
/** 署名鍵を作り直す。失敗すると日本語の文で reject される */
export const regenerateKey = () => invoke<void>("regenerate_key");
export const getProfile = () => invoke<Profile>("get_profile");
export const getHistory = () => invoke<HistoryItem[]>("get_history");
export const getStatus = () => invoke<Status>("get_status");
/** 失敗すると画面に出せる日本語の文で reject される */
export const saveProfile = (name: string, message: string) =>
  invoke<void>("save_profile", { name, message });
export const getDeliveries = () => invoke<Delivery[]>("get_deliveries");
/** まだ一度も保存していなければ null */
export const loadGame = () => invoke<string | null>("load_game");
export const saveGame = (json: string) => invoke<void>("save_game", { json });
/** 保存したあとの状態を返す。失敗すると日本語の文で reject される */
export const setEnabled = (on: boolean) => invoke<Status>("set_enabled", { on });
