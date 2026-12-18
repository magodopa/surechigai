import { INGREDIENTS, RECIPES, TOOLS, type Recipe } from "./catalog";
import type { Delivery } from "../../api";
import type { Dish, GameState } from "./state";

export type CookResult =
  | { ok: true; state: GameState; dish: Dish; discovered: boolean }
  | { ok: false; reason: string };

const MYSTERY_DISH = { recipeId: null, name: "ふしぎな料理", prefix: null, category: null, tier: 0, price: 30 };
const BEST_RARITY_SUM = 6;

export function pantry(state: GameState, deliveries: Delivery[]): Delivery[] {
  return deliveries.filter((delivery) => !state.usedDeliveries.includes(delivery.id));
}

export function cook(state: GameState, deliveries: Delivery[], deliveryIds: number[]): CookResult {
  if (deliveryIds.length < 2 || deliveryIds.length > 3) return { ok: false, reason: "材料は2つか3つ選んでください" };

  const available = pantry(state, deliveries);
  const picked = deliveryIds.flatMap((id) => available.filter((delivery) => delivery.id === id));
  const hasDuplicate = new Set(deliveryIds).size < deliveryIds.length;
  if (hasDuplicate || picked.length < deliveryIds.length) return { ok: false, reason: "使えない材料が選ばれています" };

  const recipe = findRecipe(picked.map((delivery) => delivery.ingredient));
  if (recipe?.tool && !state.tools.includes(recipe.tool)) {
    return { ok: false, reason: `${TOOLS[recipe.tool].name}がないと作れません` };
  }

  const discovered = recipe !== undefined && !state.knownRecipes.includes(recipe.id);
  const dish: Dish = {
    ...(recipe ? recipeDish(recipe, discovered, picked) : MYSTERY_DISH),
    id: state.nextDishId,
    makers: [...new Set(picked.map((delivery) => delivery.from_name))],
  };
  return {
    ok: true,
    dish,
    discovered,
    state: {
      ...state,
      knownRecipes: discovered ? [...state.knownRecipes, recipe.id] : state.knownRecipes,
      usedDeliveries: [...state.usedDeliveries, ...deliveryIds],
      shelf: [...state.shelf, dish],
      nextDishId: state.nextDishId + 1,
    },
  };
}

function findRecipe(ingredients: string[]): Recipe | undefined {
  const key = (list: string[]) => [...list].sort().join(",");
  return RECIPES.find((recipe) => key(recipe.ingredients) === key(ingredients));
}

function recipeDish(recipe: Recipe, discovered: boolean, picked: Delivery[]) {
  const base = { recipeId: recipe.id, name: recipe.name, category: recipe.category, tier: recipe.tier };
  if (discovered) return { ...base, prefix: null, price: recipe.basePrice };

  const raritySum = picked.reduce((sum, delivery) => sum + INGREDIENTS[delivery.ingredient].rarity, 0);
  const [prefix, rate] = raritySum >= BEST_RARITY_SUM ? ["とびきりの", 2] : ["おいしそうな", 1.5];
  return { ...base, prefix, price: Math.round(recipe.basePrice * rate) };
}
