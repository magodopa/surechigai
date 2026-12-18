import "./StacksFloorTools.css";
import { type CSSProperties, memo } from "react";
import { Sprite } from "../../pixel/Sprite";
import { ART_PALETTE } from "./toolArt";
import type { Truck } from "./trucks";

const LAMP = [
  ".kkkkkk.",
  "kyyyyyyk",
  "kyyyyyyk",
  "kkkkkkkk",
  ...Array<string>(10).fill("...kk..."),
  "..kkkk..",
  ".kkkkkk.",
];

/** 0〜f は、入れた順の本の場所。下の段の左から入れる */
const TRUCK = [
  "kkkkkkkkkk",
  "k89abcdefk",
  "k89abcdefk",
  "kkkkkkkkkk",
  "k01234567k",
  "k01234567k",
  "kkkkkkkkkk",
  ".kk....kk.",
];

const truckPalette = (books: string[]) => ({
  k: ART_PALETTE.k,
  ...Object.fromEntries(books.map((color, i) => [i.toString(16), color])),
});

/** 床に置いた照明 */
export const Lamp = memo(function Lamp() {
  return (
    <div className="library-stacks__lamp" aria-hidden="true">
      <Sprite bitmap={LAMP} palette={ART_PALETTE} scale={4} />
    </div>
  );
});

/** 床のブックトラック。床を歩く人より手前に描く */
export function Trucks({ trucks }: { trucks: Truck[] }) {
  return (
    <div className="library-stacks__trucks" aria-hidden="true">
      {trucks.map((truck, i) => (
        <TruckView key={i} truck={truck} index={i} />
      ))}
    </div>
  );
}

const TruckView = memo(function TruckView({ truck, index }: { truck: Truck; index: number }) {
  return (
    <div
      className={`library-stacks__truck${truck.away ? " library-stacks__truck--away" : ""}`}
      data-truck={index}
      style={{ "--index": index } as CSSProperties}
    >
      <Sprite bitmap={TRUCK} palette={truckPalette(truck.books)} scale={4} />
    </div>
  );
});
