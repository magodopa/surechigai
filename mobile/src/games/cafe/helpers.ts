import type { Delivery } from "../../api";
import { groupByPerson, type Person } from "./groups";
import type { GameState } from "./state";

const REGULAR_ENCOUNTERS = 3;

export type Helper = Person & { extraCustomers: number };

/** 材料はすれ違うたびに1つ届くので、届いた数がすれ違った回数になる */
export function availableHelpers(state: GameState, deliveries: Delivery[]): Helper[] {
  return groupByPerson(deliveries)
    .filter((person) => person.deliveries.length > (state.helped[person.fromId] ?? 0))
    .map((person) => ({
      id: person.fromId,
      name: person.name,
      extraCustomers: person.deliveries.length >= REGULAR_ENCOUNTERS ? 2 : 1,
    }));
}
