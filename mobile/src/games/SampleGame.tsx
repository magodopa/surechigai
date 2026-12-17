import type { GameProps } from "./registry";

/** ゲームの代わりに置いておく仮の画面。遷移を確かめるためだけのもの */
export function SampleGame({ onExit }: GameProps) {
  return (
    <div className="sample-game">
      <p className="sample-game__title">ここにミニゲームが入ります</p>
      <p>ゲームは registry.ts に登録すると、この画面の代わりに表示されます。</p>
      <button className="px-button" onClick={onExit}>
        あそぶ画面にもどる
      </button>
    </div>
  );
}
