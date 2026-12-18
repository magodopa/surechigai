import { describe, expect, test } from "bun:test";
import type { Delivery } from "../../api";
import { availableHelpers } from "./helpers";
import { initialState } from "./state";

const delivery = (id: number, from_name: string): Delivery => ({
  id,
  from_id: `id-${from_name}`,
  from_name,
  ingredient: "milk",
  received_at_secs: id,
});

const deliveries = [delivery(1, "そら"), delivery(2, "みお"), delivery(3, "そら"), delivery(4, "そら")];

describe("availableHelpers", () => {
  test("すれ違った人が手伝えて、3回以上すれ違った人はお客さんを多く呼ぶ", () => {
    expect(availableHelpers(initialState(), deliveries)).toEqual([
      { id: "id-そら", name: "そら", extraCustomers: 2 },
      { id: "id-みお", name: "みお", extraCustomers: 1 },
    ]);
  });

  test("すれ違った回数だけ手伝うと、次に会うまで手伝えない", () => {
    const state = { ...initialState(), helped: { "id-そら": 2, "id-みお": 1 } };

    expect(availableHelpers(state, deliveries).map((helper) => helper.name)).toEqual(["そら"]);
  });
});
