import "./StacksFloorTools.css";
import { type CSSProperties, memo } from "react";
import { Sprite } from "../../pixel/Sprite";
import { ART_PALETTE } from "./toolArt";

/** 床に並べるブックトラックの上限 */
const MAX_TRUCKS = 3;

const LAMP = [
  ".kkkkkk.",
  "kyyyyyyk",
  "kyyyyyyk",
  "kkkkkkkk",
  ...Array<string>(10).fill("...kk..."),
  "..kkkk..",
  ".kkkkkk.",
];

const TRUCK = [
  "kkkkkkkkkk",
  "k........k",
  "k........k",
  "kkkkkkkkkk",
  "k........k",
  "k........k",
  "kkkkkkkkkk",
  ".kk....kk.",
];

/** 床に置いた照明 */
export const Lamp = memo(function Lamp() {
  return (
    <div className="library-stacks__lamp" aria-hidden="true">
      <Sprite bitmap={LAMP} palette={ART_PALETTE} scale={4} />
    </div>
  );
});

/** 床のブックトラック。床を歩く人より手前に描く */
export const Trucks = memo(function Trucks({ count }: { count: number }) {
  return (
    <div className="library-stacks__trucks" aria-hidden="true">
      {Array.from({ length: Math.min(MAX_TRUCKS, count) }, (_, i) => (
        <div key={i} className="library-stacks__truck" style={{ "--index": i } as CSSProperties}>
          <Sprite bitmap={TRUCK} palette={ART_PALETTE} scale={4} />
        </div>
      ))}
    </div>
  );
});
