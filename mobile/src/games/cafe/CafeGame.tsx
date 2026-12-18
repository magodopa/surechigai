import "./cafe.css";
import { useEffect, useState } from "react";
import { api, type Delivery } from "../../api";
import type { GameProps } from "../registry";
import { DeliveriesScreen } from "./DeliveriesScreen";
import { pantry } from "./kitchen";
import { parseState, type GameState } from "./state";

type Loaded = { deliveries: Delivery[]; state: GameState };

/** Tauri のコマンドは文字列で、parseState は Error で失敗を伝えてくる */
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function CafeGame({ onExit }: GameProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([api.getDeliveries(), api.loadGame()])
      .then(([deliveries, json]) => alive && setLoaded({ deliveries, state: parseState(json) }))
      .catch((e) => alive && setError(messageOf(e)));
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <div className="cafe cafe--message">
        <p role="alert">{error}</p>
        <button className="px-button" onClick={onExit}>
          あそぶ画面にもどる
        </button>
      </div>
    );
  }
  if (!loaded) {
    return (
      <div className="cafe cafe--message">
        <p>お店をひらいています</p>
      </div>
    );
  }
  return (
    <div className="cafe">
      <DeliveriesScreen money={loaded.state.money} items={pantry(loaded.state, loaded.deliveries)} />
    </div>
  );
}
