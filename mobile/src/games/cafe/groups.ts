import type { Delivery } from "../../api";
import { INGREDIENTS } from "./catalog";

export type Person = { id: string; name: string };
export type PersonGroup = { fromId: string; name: string; rarity: number; deliveries: Delivery[] };
export type IngredientGroup = { ingredient: string; deliveries: Delivery[] };

export function groupByPerson(deliveries: Delivery[]): PersonGroup[] {
  const ids = [...new Set(deliveries.map((delivery) => delivery.from_id))];
  return ids.map((fromId) => {
    const theirs = deliveries.filter((delivery) => delivery.from_id === fromId);
    return {
      fromId,
      name: theirs[0].from_name,
      rarity: Math.max(...theirs.map((delivery) => INGREDIENTS[delivery.ingredient].rarity)),
      deliveries: theirs,
    };
  });
}

/** 冷蔵庫の並びが届いた順で入れ替わらないように、材料の一覧の順にする */
export function groupByIngredient(deliveries: Delivery[]): IngredientGroup[] {
  return Object.keys(INGREDIENTS)
    .map((ingredient) => ({ ingredient, deliveries: deliveries.filter((delivery) => delivery.ingredient === ingredient) }))
    .filter((group) => group.deliveries.length > 0);
}

export function recentPeople(deliveries: Delivery[], count: number): Person[] {
  const newestFirst = [...deliveries].sort((a, b) => b.received_at_secs - a.received_at_secs);
  const people = new Map(newestFirst.map((delivery) => [delivery.from_id, delivery.from_name]));
  return [...people].slice(0, count).map(([id, name]) => ({ id, name }));
}
