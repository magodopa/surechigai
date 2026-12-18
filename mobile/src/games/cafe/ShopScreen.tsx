import { useState } from "react";
import { Sprite } from "../../pixel/Sprite";
import { RECIPES, TOOLS, type Category, type Recipe } from "./catalog";
import { IngredientTag } from "./IngredientTag";
import { buyHint, buyRecipe, buyTool, HINT_PRICE, recipePrice, type ShopResult } from "./shop";
import { COIN } from "./sprites";
import type { GameState } from "./state";

const CATEGORY_NAMES: Record<Category, string> = { drink: "飲みもの", food: "食べもの", sweet: "おやつ" };

interface Props {
  state: GameState;
  onChange: (next: GameState) => void;
}

export function ShopScreen({ state, onChange }: Props) {
  /** どの品物で失敗したか。理由はその品物のすぐ下に出す */
  const [failure, setFailure] = useState<{ item: string; reason: string } | null>(null);

  const attempt = (item: string, result: ShopResult) => {
    if (!result.ok) {
      setFailure({ item, reason: result.reason });
      return;
    }
    setFailure(null);
    onChange(result.state);
  };
  const reasonFor = (item: string) =>
    failure?.item === item && (
      <p className="cafe-reason" role="status">
        {failure.reason}
      </p>
    );

  const unknown = RECIPES.filter((recipe) => !state.knownRecipes.includes(recipe.id));
  const known = RECIPES.filter((recipe) => state.knownRecipes.includes(recipe.id));

  return (
    <div className="cafe-panel cafe-panel--plain">
      <div className="cafe-shop-head">
        <h2 className="cafe-title">ショップ</h2>
        <p className="cafe-balance">
          <Sprite {...COIN} scale={2} title="お金" />
          {state.money.toLocaleString()}
        </p>
      </div>

      <div className="cafe-heading">
        <h3>調理道具</h3>
      </div>
      <ul className="cafe-list">
        {Object.entries(TOOLS).map(([id, tool]) => (
          <li key={id} className="cafe-shop-item">
            <div className="cafe-shop-item__row">
              <span>{tool.name}</span>
              {state.tools.includes(id) ? (
                <span className="cafe-soft">持っています</span>
              ) : (
                <button
                  className="px-button cafe-buy"
                  onClick={() => attempt(id, buyTool(state, id))}
                  aria-label={`${tool.name}を買う ${tool.price}`}
                >
                  買う
                  <Price value={tool.price} />
                </button>
              )}
            </div>
            {reasonFor(id)}
          </li>
        ))}
      </ul>

      <div className="cafe-heading">
        <h3>レシピ</h3>
      </div>
      {unknown.length === 0 ? (
        <p className="cafe-empty">知らないレシピは、もうありません</p>
      ) : (
        <ul className="cafe-list">
          {unknown.map((recipe) => (
            <li key={recipe.id} className="cafe-shop-item">
              <RecipeSummary recipe={recipe} title="？？？" revealed={state.hints[recipe.id] ?? 0} />
              <div className="cafe-shop-item__buttons">
                <button className="px-button cafe-buy" onClick={() => attempt(recipe.id, buyHint(state, recipe.id))}>
                  ヒント
                  <Price value={HINT_PRICE} />
                </button>
                <button className="px-button cafe-buy" onClick={() => attempt(recipe.id, buyRecipe(state, recipe.id))}>
                  レシピを買う
                  <Price value={recipePrice(recipe)} />
                </button>
              </div>
              {reasonFor(recipe.id)}
            </li>
          ))}
        </ul>
      )}

      <div className="cafe-heading">
        <h3>レシピ帳</h3>
      </div>
      {known.length === 0 ? (
        <p className="cafe-empty">まだ何も書かれていません。はじめての組み合わせで料理を作ると、ここに書き残されます</p>
      ) : (
        <ul className="cafe-list">
          {known.map((recipe) => (
            <li key={recipe.id} className="cafe-shop-item">
              <RecipeSummary recipe={recipe} title={recipe.name} revealed={recipe.ingredients.length} />
              {recipe.tool && <p className="cafe-soft cafe-small">{TOOLS[recipe.tool].name}を使います</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RecipeSummary({ recipe, title, revealed }: { recipe: Recipe; title: string; revealed: number }) {
  return (
    <>
      <div className="cafe-shop-item__row">
        <span>{title}</span>
        <span className="cafe-soft cafe-small">
          {CATEGORY_NAMES[recipe.category]}・ランク {recipe.tier}
        </span>
      </div>
      <div className="cafe-tags">
        {recipe.ingredients.map((ingredient, i) =>
          i < revealed ? (
            <IngredientTag key={i} ingredient={ingredient} />
          ) : (
            <span key={i} className="cafe-tag cafe-tag--unknown">
              ？
            </span>
          ),
        )}
      </div>
    </>
  );
}

function Price({ value }: { value: number }) {
  return (
    <span className="cafe-price">
      <Sprite {...COIN} scale={2} />
      {value}
    </span>
  );
}
