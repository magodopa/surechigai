import { RECIPES, TOOLS, type Recipe } from "./catalog";
import type { GameState } from "./state";

export type ShopResult = { ok: true; state: GameState } | { ok: false; reason: string };

export const HINT_PRICE = 50;

export function recipePrice(recipe: Recipe): number {
  return recipe.tier * 150;
}

export function buyRecipe(state: GameState, recipeId: string): ShopResult {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: "そのレシピはありません" };
  if (state.knownRecipes.includes(recipeId)) return { ok: false, reason: "もう知っているレシピです" };

  return pay(state, recipePrice(recipe), { knownRecipes: [...state.knownRecipes, recipeId] });
}

export function buyHint(state: GameState, recipeId: string): ShopResult {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: "そのレシピはありません" };
  if (state.knownRecipes.includes(recipeId)) return { ok: false, reason: "もう知っているレシピです" };

  const revealed = state.hints[recipeId] ?? 0;
  if (revealed >= recipe.ingredients.length) return { ok: false, reason: "材料はもう全部わかっています" };

  return pay(state, HINT_PRICE, { hints: { ...state.hints, [recipeId]: revealed + 1 } });
}

export function buyTool(state: GameState, toolId: string): ShopResult {
  const tool = TOOLS[toolId];
  if (!tool) return { ok: false, reason: "その道具はありません" };
  if (state.tools.includes(toolId)) return { ok: false, reason: "もう持っている道具です" };

  return pay(state, tool.price, { tools: [...state.tools, toolId] });
}

function pay(state: GameState, price: number, changes: Partial<GameState>): ShopResult {
  if (state.money < price) return { ok: false, reason: "お金が足りません" };
  return { ok: true, state: { ...state, ...changes, money: state.money - price } };
}
