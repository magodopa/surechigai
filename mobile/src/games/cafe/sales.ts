import { SETS, type SetRule, type SetSlot } from "./catalog";
import type { Dish, GameState } from "./state";

export type Receipt = {
  lines: { dishId: number; name: string; price: number }[];
  sets: { name: string; multiplier: number; dishIds: number[] }[];
  total: number;
};

export function openShop(state: GameState): { state: GameState; receipt: Receipt } {
  const sets = assignSets(state.shelf);
  const multiplierOf = (dish: Dish) => sets.find((set) => set.dishIds.includes(dish.id))?.multiplier ?? 1;
  const total = Math.round(state.shelf.reduce((sum, dish) => sum + dish.price * multiplierOf(dish), 0));
  const lines = state.shelf.map((dish) => ({ dishId: dish.id, name: dish.name, price: dish.price }));

  return { state: { ...state, money: state.money + total, shelf: [] }, receipt: { lines, sets, total } };
}

function assignSets(shelf: Dish[]): Receipt["sets"] {
  const sets: Receipt["sets"] = [];
  let rest = [...shelf].sort((a, b) => b.price - a.price);

  for (const rule of [...SETS].sort((a, b) => b.multiplier - a.multiplier)) {
    for (let dishes = takeSet(rule, rest); dishes; dishes = takeSet(rule, rest)) {
      const dishIds = dishes.map((dish) => dish.id);
      sets.push({ name: rule.name, multiplier: rule.multiplier, dishIds });
      rest = rest.filter((dish) => !dishIds.includes(dish.id));
    }
  }
  return sets;
}

/** dishes は値段の高い順に並んでいるので、先に見つかった料理を入れれば高い料理が優先される */
function takeSet(rule: SetRule, dishes: Dish[]): Dish[] | null {
  const taken: Dish[] = [];
  for (const slot of rule.slots) {
    const dish = dishes.find((candidate) => !taken.includes(candidate) && fits(slot, candidate));
    if (!dish) return null;
    taken.push(dish);
  }
  return taken;
}

function fits(slot: SetSlot, dish: Dish): boolean {
  return "recipeId" in slot ? dish.recipeId === slot.recipeId : dish.category === slot.category;
}
