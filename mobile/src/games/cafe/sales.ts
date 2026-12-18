import type { Delivery } from "../../api";
import { SETS, type SetRule, type SetSlot } from "./catalog";
import { recentPeople, type Person } from "./groups";
import type { Helper } from "./helpers";
import type { Dish, GameState } from "./state";

/** 料理1つで出せる人数分 */
export const SERVINGS = 3;

const MIN_CUSTOMERS = 3;
const MAX_CUSTOMERS = 5;
const TWO_DISHES_CHANCE = 0.4;
const LEFTOVER_RATE = 0.5;

export type Order = { customer: Person; dishes: Dish[]; set: { name: string; multiplier: number } | null; total: number };

export type Receipt = {
  helper: Helper | null;
  orders: Order[];
  leftovers: { dish: Dish; count: number; total: number }[];
  total: number;
};

export function openShop(
  state: GameState,
  deliveries: Delivery[],
  helper: Helper | null = null,
  random: () => number = Math.random,
): { state: GameState; receipt: Receipt } {
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
  const drawn = MIN_CUSTOMERS + Math.floor(random() * (MAX_CUSTOMERS - MIN_CUSTOMERS + 1));
  const count = drawn + (helper?.extraCustomers ?? 0);
  const visitors = deliveries.filter((delivery) => delivery.from_id !== helper?.id);

  const orders: Order[] = [];
  const leftOf = (dish: Dish) => SERVINGS - orders.filter((order) => order.dishes.includes(dish)).length;
  for (const customer of invite(state, visitors, count)) {
    const available = state.shelf.filter((dish) => leftOf(dish) > 0);
    if (available.length === 0) break;
    const first = pick(available);
    const wantsTwo = random() < TWO_DISHES_CHANCE;
    const others = available.filter((dish) => dish.recipeId !== first.recipeId);
    orders.push(toOrder(customer, wantsTwo && others.length > 0 ? [first, pick(others)] : [first]));
  }

  const leftovers = state.shelf
    .map((dish) => ({ dish, count: leftOf(dish), total: Math.round(dish.price * leftOf(dish) * LEFTOVER_RATE) }))
    .filter((leftover) => leftover.count > 0);
  const total = [...orders, ...leftovers].reduce((sum, sold) => sum + sold.total, 0);

  const helped = helper ? { ...state.helped, [helper.id]: (state.helped[helper.id] ?? 0) + 1 } : state.helped;
  return {
    state: { ...state, money: state.money + total, shelf: [], helped },
    receipt: { helper, orders, leftovers, total },
  };
}

function invite(state: GameState, deliveries: Delivery[], count: number): Person[] {
  const people = recentPeople(deliveries, count);
  // 料理の番号を混ぜて、営業のたびに違う姿の旅人が来るようにする
  const travelers = Array.from({ length: count - people.length }, (_, i) => ({
    id: `traveler-${state.nextDishId}-${i}`,
    name: "旅のお客さん",
  }));
  return [...people, ...travelers];
}

function toOrder(customer: Person, dishes: Dish[]): Order {
  const rule = SETS.filter((set) => isSet(set, dishes)).sort((a, b) => b.multiplier - a.multiplier)[0];
  const price = dishes.reduce((sum, dish) => sum + dish.price, 0);
  return {
    customer,
    dishes,
    set: rule ? { name: rule.name, multiplier: rule.multiplier } : null,
    total: Math.round(price * (rule?.multiplier ?? 1)),
  };
}

function isSet({ slots: [a, b] }: SetRule, dishes: Dish[]): boolean {
  if (dishes.length < 2) return false;
  const [x, y] = dishes;
  return (fits(a, x) && fits(b, y)) || (fits(a, y) && fits(b, x));
}

function fits(slot: SetSlot, dish: Dish): boolean {
  return "recipeId" in slot ? dish.recipeId === slot.recipeId : dish.category === slot.category;
}
