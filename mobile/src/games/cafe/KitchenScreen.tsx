import { useEffect, useState } from "react";
import type { Delivery } from "../../api";
import { displayName } from "../../format";
import { Sprite } from "../../pixel/Sprite";
import { CafeScene } from "./CafeScene";
import { INGREDIENTS } from "./catalog";
import { COOKING_MS, CookingPot, RevealedDish } from "./CookingShow";
import { groupByIngredient } from "./groups";
import { IngredientTag } from "./IngredientTag";
import { cook, pantry, qualityOf } from "./kitchen";
import { prefersReducedMotion } from "./motion";
import { SERVINGS } from "./sales";
import { COIN, INGREDIENT_SPRITES } from "./sprites";
import type { Dish, GameState } from "./state";

const POT_SIZE = 3;
const MIN_TO_COOK = 2;

type Cooked = { dish: Dish; discovered: boolean; used: Delivery[] };

interface Props {
  state: GameState;
  deliveries: Delivery[];
  onChange: (next: GameState) => void;
  onSales: () => void;
}

export function KitchenScreen({ state, deliveries, onChange, onSales }: Props) {
  const [selected, setSelected] = useState<Delivery[]>([]);
  const [cooked, setCooked] = useState<Cooked | null>(null);
  const [isCooking, setIsCooking] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!isCooking || !cooked) return;
    const timer = setTimeout(() => setIsCooking(false), COOKING_MS[qualityOf(cooked.dish)]);
    return () => clearTimeout(timer);
  }, [isCooking, cooked]);

  const items = pantry(state, deliveries);
  const isSelected = (delivery: Delivery) => selected.some((s) => s.id === delivery.id);
  const fridge = groupByIngredient(items).map((group) => ({ ...group, left: group.deliveries.filter((d) => !isSelected(d)) }));
  const leftCount = items.length - selected.length;
  const isPotFull = selected.length === POT_SIZE;

  const add = (delivery: Delivery) => {
    setCooked(null);
    setReason("");
    setSelected([...selected, delivery]);
  };
  const remove = (delivery: Delivery) => {
    setReason("");
    setSelected(selected.filter((s) => s.id !== delivery.id));
  };
  const handleCook = () => {
    const result = cook(state, deliveries, selected.map((s) => s.id));
    if (!result.ok) {
      setReason(result.reason);
      return;
    }
    onChange(result.state);
    setCooked({ dish: result.dish, discovered: result.discovered, used: selected });
    setIsCooking(!prefersReducedMotion());
    setSelected([]);
  };

  if (cooked && isCooking) {
    return (
      <>
        <CafeScene label="なべで料理を作っている" money={state.money}>
          <div className="cafe-window" />
          <CookingPot quality={qualityOf(cooked.dish)} ingredients={cooked.used.map((d) => d.ingredient)} />
        </CafeScene>
        <div className="cafe-panel">
          <h2 className="cafe-title">料理しています</h2>
          <p className="cafe-sub">何ができるかは、できあがってのお楽しみです</p>
          <div className="cafe-actions">
            <button className="px-button" onClick={() => setIsCooking(false)}>
              とばす
            </button>
          </div>
        </div>
      </>
    );
  }

  const sceneLabel = cooked
    ? `カウンターに、できたての${cooked.dish.name}が置いてある`
    : selected.length > 0
      ? `カウンターに、${selected.map((s) => INGREDIENTS[s.ingredient].name).join("と")}が置いてある`
      : "まだ何も置いていないカウンター";

  return (
    <>
      <CafeScene label={sceneLabel} money={state.money}>
        <div className="cafe-window" />
        {cooked ? (
          <RevealedDish dish={cooked.dish} />
        ) : (
          <div className="cafe-counter-items">
            {selected.map((s) => (
              <Sprite key={s.id} {...INGREDIENT_SPRITES[s.ingredient]} scale={3} />
            ))}
          </div>
        )}
      </CafeScene>

      <div className="cafe-panel">
        {cooked ? (
          <CookedDish {...cooked} />
        ) : (
          <>
            <h2 className="cafe-title">キッチン</h2>
            <p className="cafe-sub">
              {selected.length > 0
                ? "なべの材料を押すと、冷蔵庫に戻せます"
                : "冷蔵庫の材料を2つか3つ選んで、なべに入れます"}
            </p>
            <ul className="cafe-pot" aria-label="なべ">
              {Array.from({ length: POT_SIZE }, (_, i) => {
                const delivery = selected[i];
                return (
                  <li key={delivery?.id ?? `empty-${i}`}>
                    {delivery ? (
                      <button
                        className="cafe-slot"
                        onClick={() => remove(delivery)}
                        aria-label={`${INGREDIENTS[delivery.ingredient].name}をなべから出す`}
                      >
                        <Sprite {...INGREDIENT_SPRITES[delivery.ingredient]} scale={3} />
                        <span className="cafe-slot__remove" aria-hidden="true">
                          ×
                        </span>
                      </button>
                    ) : (
                      <div className="cafe-slot cafe-slot--empty" />
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="cafe-heading">
          <h3>冷蔵庫</h3>
          <span>のこり {leftCount}こ</span>
        </div>
        {fridge.length === 0 ? (
          <p className="cafe-empty">冷蔵庫は空です。すれちがうと、相手が材料を届けてくれます</p>
        ) : (
          <ul className="cafe-fridge">
            {fridge.map((group) => (
              <li key={group.ingredient}>
                <button
                  className="cafe-fridge__item"
                  onClick={() => add(group.left[0])}
                  disabled={group.left.length === 0 || isPotFull}
                >
                  <Sprite {...INGREDIENT_SPRITES[group.ingredient]} scale={3} />
                  {INGREDIENTS[group.ingredient].name}
                  <span className="cafe-fridge__count">×{group.left.length}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="cafe-note">棚に並んでいる料理 {state.shelf.length}品</p>
        {reason && (
          <p className="cafe-reason" role="status">
            {reason}
          </p>
        )}
        {cooked ? (
          <div className="cafe-actions cafe-actions--pair">
            <button className="px-button" onClick={() => setCooked(null)}>
              もう一つ作る
            </button>
            <button className="px-button cafe-button--primary" onClick={onSales}>
              営業する
            </button>
          </div>
        ) : (
          <div className="cafe-actions">
            <button
              className="px-button cafe-button--primary"
              onClick={handleCook}
              disabled={selected.length < MIN_TO_COOK}
            >
              つくる
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function CookedDish({ dish, discovered, used }: Cooked) {
  const unit = dish.category === "drink" ? "1杯" : "1皿";
  return (
    <>
      {dish.prefix && <p className="cafe-sub cafe-sub--prefix">{dish.prefix}</p>}
      <h2 className="cafe-title">{dish.name}</h2>
      <div className="cafe-dish-meta">
        {dish.tier > 0 && <span className="cafe-rank">ランク {dish.tier}</span>}
        <span className="cafe-price">
          <Sprite {...COIN} scale={2} title="お金" />
          {dish.price} <span className="cafe-soft">/ {unit}({SERVINGS}人前できました)</span>
        </span>
      </div>
      <div className="cafe-tags cafe-tags--used">
        {used.map((delivery) => (
          <IngredientTag key={delivery.id} ingredient={delivery.ingredient}>
            <span className="cafe-soft">{displayName(delivery.from_name)}</span>
          </IngredientTag>
        ))}
      </div>
      {discovered && <p className="cafe-sub">はじめての組み合わせなので、レシピ帳に書き残しました</p>}
    </>
  );
}
