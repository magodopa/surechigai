import type { ComponentType } from "react";
import { CafeGame } from "./cafe/CafeGame";
import { SampleGame } from "./SampleGame";

/** ミニゲームが受け取るもの。遊び終わったら onExit を呼ぶと「あそぶ」画面に戻る */
export interface GameProps {
  onExit: () => void;
}

export interface GameEntry {
  id: string;
  title: string;
  /** 「あそぶ」画面のタイルの色 */
  color: string;
  component: ComponentType<GameProps>;
}

/**
 * ミニゲームの一覧。ゲームを追加するときは、ここに1行足すだけで入り口ができる。
 * 喫茶のほかは仮のサンプル
 */
export const GAMES: GameEntry[] = [
  { id: "cafe", title: "すれちがい喫茶", color: "#D2A679", component: CafeGame },
  { id: "sample-2", title: "ミニゲーム2", color: "#5EC8FF", component: SampleGame },
  { id: "sample-3", title: "ミニゲーム3", color: "#FFD23F", component: SampleGame },
  { id: "sample-4", title: "ミニゲーム4", color: "#7ED957", component: SampleGame },
];
