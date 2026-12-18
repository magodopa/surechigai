import type { ReactNode } from "react";
import { Sprite } from "../../pixel/Sprite";
import { COIN } from "./sprites";

interface Props {
  /** 絵の中身を読み上げで伝える文 */
  label: string;
  money: number;
  children: ReactNode;
}

/** お店の壁とカウンター。窓や人や料理は画面ごとに children で置く */
export function CafeScene({ label, money, children }: Props) {
  return (
    <div className="cafe-scene">
      <div className="cafe-scene__art" role="img" aria-label={label}>
        <div className="cafe-scene__band" />
        <div className="cafe-scene__counter" />
        {children}
      </div>
      <p className="cafe-money">
        <Sprite {...COIN} scale={2} title="お金" />
        {money.toLocaleString()}
      </p>
    </div>
  );
}
