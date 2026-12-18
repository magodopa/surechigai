import "./StacksFlights.css";
import type { CSSProperties } from "react";
import { type Point, pointVars } from "./StacksPrizes";

/** 手元やブックトラックへ飛んでいる本。from と to は中心の位置、scale はアバターの大きさ */
export type Flight = { id: number; from: Point; to: Point; color: string; scale: number };

export function StacksFlights({ flights }: { flights: Flight[] }) {
  return (
    <div className="library-stacks__flights" aria-hidden="true">
      {flights.map((f) => (
        <i
          key={f.id}
          className="library-stacks__flight"
          style={
            { ...pointVars(f.from, "from"), ...pointVars(f.to, "to"), "--scale": f.scale, background: f.color } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
