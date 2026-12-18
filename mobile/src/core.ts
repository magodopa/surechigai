// Tauri のコマンドを呼ぶのはこのファイルだけ。画面を替えるときはここを差し替える
import { invoke } from "@tauri-apps/api/core";
import type {
  AwayReport,
  FacilityId,
  LibraryOpened,
  LibraryState,
  LibraryTapped,
  LibraryUpdate,
  ToolId,
  Volume,
} from "./games/library/types";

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

// ミニゲーム「書庫のさがしもの」。どれも、その時刻まで進めてから処理する。できない操作(しおり不足など)は何も起きない
/** ゲームを開いたときに1回だけ呼ぶ */
export const libraryOpen = () => invoke<LibraryOpened>("library_open");
/** ゲームを開いている間、1秒ごとに呼ぶ */
export const libraryState = () => invoke<LibraryUpdate>("library_state");
/** ゲームを開かずに、留守の間の進みだけを見る。まだ始めていなければ null */
export const libraryAway = () => invoke<AwayReport | null>("library_away");
export const libraryTap = (count: number) => invoke<LibraryTapped>("library_tap", { count });
export const libraryBuyTool = (tool: ToolId) => invoke<LibraryState>("library_buy_tool", { tool });
export const libraryBuyFacility = (facility: FacilityId) => invoke<LibraryState>("library_buy_facility", { facility });
export const libraryShelve = ({ series, volume }: Volume) => invoke<LibraryState>("library_shelve", { series, volume });
export const libraryGive = ({ series, volume }: Volume, helperId: string) =>
  invoke<LibraryState>("library_give", { series, volume, helperId });
/** 目的の本を見つけたあと、次の書庫に移る */
export const libraryNext = () => invoke<LibraryState>("library_next");
