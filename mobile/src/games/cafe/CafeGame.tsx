import "./cafe.css";
import { useEffect, useState } from "react";
import { api, type Delivery } from "../../api";
import type { GameProps } from "../registry";
import { CafeTabs, type Screen } from "./CafeTabs";
import { DeliveriesScreen } from "./DeliveriesScreen";
import { KitchenScreen } from "./KitchenScreen";
import { pantry } from "./kitchen";
import { SalesScreen } from "./SalesScreen";
import { ShopScreen } from "./ShopScreen";
import { parseState, serializeState, type GameState } from "./state";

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
  return <Cafe deliveries={loaded.deliveries} initialState={loaded.state} />;
}

function Cafe({ deliveries, initialState }: { deliveries: Delivery[]; initialState: GameState }) {
  const [state, setState] = useState(initialState);
  const [screen, setScreen] = useState<Screen>(() =>
    pantry(initialState, deliveries).length > 0 ? "deliveries" : "kitchen",
  );
  const [saveError, setSaveError] = useState("");

  // 保存に失敗しても遊んだ分は画面に残し、次に保存できたときにまとめて書き込まれる
  const update = (next: GameState) => {
    setState(next);
    api.saveGame(serializeState(next)).then(
      () => setSaveError(""),
      (e) => setSaveError(messageOf(e)),
    );
  };

  return (
    <div className="cafe">
      {saveError && (
        <p className="cafe-save-error" role="alert">
          {saveError}
        </p>
      )}
      <CafeTabs current={screen} onChange={setScreen} />
      {screen === "deliveries" && (
        <DeliveriesScreen money={state.money} items={pantry(state, deliveries)} onKitchen={() => setScreen("kitchen")} />
      )}
      {screen === "kitchen" && (
        <KitchenScreen
          state={state}
          deliveries={deliveries}
          onChange={update}
          onSales={() => setScreen("sales")}
        />
      )}
      {screen === "sales" && (
        <SalesScreen
          state={state}
          deliveries={deliveries}
          onChange={update}
          onKitchen={() => setScreen("kitchen")}
          onShop={() => setScreen("shop")}
        />
      )}
      {screen === "shop" && <ShopScreen state={state} onChange={update} />}
    </div>
  );
}
