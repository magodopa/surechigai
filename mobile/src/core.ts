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

export const getStartupError = () => invoke<string | null>("get_startup_error");
export const getProfile = () => invoke<Profile>("get_profile");
export const getHistory = () => invoke<HistoryItem[]>("get_history");
/** 失敗すると画面に出せる日本語の文で reject される */
export const saveProfile = (name: string, message: string) =>
  invoke<void>("save_profile", { name, message });
