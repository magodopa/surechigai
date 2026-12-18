import { useState } from "react";
import type { Delivery } from "../../api";
import { avatarFor } from "../../pixel/avatarSprite";
import { Sprite } from "../../pixel/Sprite";
import { CafeScene } from "./CafeScene";
import { recentPeople } from "./groups";
import { HelperPicker } from "./HelperPicker";
import { availableHelpers, type Helper } from "./helpers";
import { prefersReducedMotion } from "./motion";
import { openShop, SERVINGS, type Receipt } from "./sales";
import { SalesReceipt } from "./SalesReceipt";
import { SalesShow } from "./SalesShow";
import { COIN, dishSprite } from "./sprites";
import type { GameState } from "./state";

const CUSTOMERS_IN_SCENE = 3;
const DISHES_IN_SCENE = 5;

interface Props {
  state: GameState;
  deliveries: Delivery[];
  onChange: (next: GameState) => void;
  onKitchen: () => void;
  onShop: () => void;
}

export function SalesScreen({ state, deliveries, onChange, onKitchen, onShop }: Props) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [helper, setHelper] = useState<Helper | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const customers = recentPeople(deliveries, CUSTOMERS_IN_SCENE);
  const helpers = availableHelpers(state, deliveries);
  const shelf = state.shelf;
  const hiddenDishes = shelf.length - DISHES_IN_SCENE;

  const handleOpen = () => {
    const result = openShop(state, deliveries, helper);
    onChange(result.state);
    setReceipt(result.receipt);
    setIsOpen(!prefersReducedMotion());
  };

  if (receipt && isOpen) {
    return <SalesShow receipt={receipt} startMoney={state.money - receipt.total} onFinish={() => setIsOpen(false)} />;
  }

  const sceneLabel = receipt
    ? "料理が売れて、カウンターにお金が置いてある"
    : shelf.length > 0
      ? `カウンターに料理が${shelf.length}品並び、お客さんが待っている`
      : "料理のない、静かなカウンター";

  return (
    <>
      <CafeScene label={sceneLabel} money={state.money}>
        <div className="cafe-window" />
        <div className="cafe-visitors">
          {customers.map(({ id }) => (
            <Sprite key={id} {...avatarFor(id)} scale={3} />
          ))}
        </div>
        <div className="cafe-served">
          {receipt
            ? receipt.orders.map((order) => <Sprite key={order.customer.id} {...COIN} scale={3} />)
            : shelf.slice(0, DISHES_IN_SCENE).map((dish) => <Sprite key={dish.id} {...dishSprite(dish.category)} scale={2} />)}
          {!receipt && hiddenDishes > 0 && <span className="cafe-more">+{hiddenDishes}</span>}
        </div>
      </CafeScene>

      <div className="cafe-panel">
        {receipt ? (
          <SalesReceipt receipt={receipt} money={state.money} />
        ) : (
          <>
            <h2 className="cafe-title">営業</h2>
            {shelf.length === 0 ? (
              <p className="cafe-empty">棚に料理がありません。キッチンで作った料理が、ここに並びます</p>
            ) : (
              <>
                <p className="cafe-sub">棚に {shelf.length}品 並んでいます。1品で{SERVINGS}人前出せます</p>
                <ul className="cafe-list">
                  {shelf.map((dish) => (
                    <li key={dish.id} className="cafe-row">
                      <Sprite {...dishSprite(dish.category)} scale={2} />
                      <span>
                        {dish.prefix && <span className="cafe-soft">{dish.prefix}</span>}
                        {dish.name}
                      </span>
                      <span className="cafe-price">
                        <Sprite {...COIN} scale={2} />
                        {dish.price}
                      </span>
                    </li>
                  ))}
                </ul>
                {helpers.length > 0 && <HelperPicker helpers={helpers} selected={helper} onSelect={setHelper} />}
              </>
            )}
          </>
        )}

        {receipt ? (
          <div className="cafe-actions cafe-actions--pair">
            <button className="px-button" onClick={onKitchen}>
              キッチン
            </button>
            <button className="px-button cafe-button--primary" onClick={onShop}>
              ショップ
            </button>
          </div>
        ) : (
          <div className="cafe-actions">
            {shelf.length === 0 ? (
              <button className="px-button cafe-button--primary" onClick={onKitchen}>
                キッチンへ
              </button>
            ) : (
              <button className="px-button cafe-button--primary" onClick={handleOpen}>
                お店を開ける
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
