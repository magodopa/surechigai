import { Sprite } from "../../pixel/Sprite";
import { formatCount } from "./text";

const BITMAP = [
  "kkkkkkk",
  "kgggggk",
  "kgggggk",
  "kgggggk",
  "kgggggk",
  "kgggggk",
  "kggkggk",
  "kgk.kgk",
  "kk...kk",
];
const PALETTE = { k: "var(--ink)", g: "var(--mint)" };

/** しおりの枚数。「しおり」とは書かずアイコンで表し、読み上げにだけ名前を付ける */
export function Shiori({ amount, scale = 2 }: { amount: number; scale?: number }) {
  return (
    <span className="library-shiori">
      <Sprite bitmap={BITMAP} palette={PALETTE} scale={scale} title="しおり" />
      <span>{formatCount(amount)}</span>
    </span>
  );
}
