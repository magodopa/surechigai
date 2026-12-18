import { describe, expect, test } from "bun:test";
import { cook, pantry } from "./kitchen";
import type { Delivery } from "../../api";
import { initialState, type GameState } from "./state";

const delivery = (id: number, ingredient: string, from_name = "あおい"): Delivery => ({
  id,
  from_id: `id-${from_name}`,
  from_name,
  ingredient,
  received_at_secs: 1_700_000_000 + id,
});

const deliveries = [
  delivery(1, "milk"),
  delivery(2, "coffee_bean", "そら"),
  delivery(3, "honey", "そら"),
  delivery(4, "bread"),
  delivery(5, "butter"),
  delivery(6, "egg"),
  delivery(7, "sugar"),
];

const cookOk = (state: GameState, ids: number[]) => {
  const result = cook(state, deliveries, ids);
  if (!result.ok) throw new Error(result.reason);
  return result;
};

describe("pantry", () => {
  test("まだ使っていない材料だけを返す", () => {
    const state = { ...initialState(), usedDeliveries: [1, 3] };
    expect(pantry(state, deliveries).map((d) => d.id)).toEqual([2, 4, 5, 6, 7]);
  });
});

describe("cook", () => {
  test("知らないレシピは、ふつうの料理になってレシピを覚える", () => {
    const before = initialState();
    const { state, dish, discovered } = cookOk(before, [1, 2]);

    expect(discovered).toBe(true);
    expect(dish).toEqual({
      id: 1,
      recipeId: "cafe_latte",
      name: "カフェラテ",
      prefix: null,
      category: "drink",
      tier: 1,
      price: 120,
      makers: ["あおい", "そら"],
    });
    expect(state.knownRecipes).toEqual(["cafe_latte"]);
    expect(state.usedDeliveries).toEqual([1, 2]);
    expect(state.shelf).toEqual([dish]);
    expect(state.nextDishId).toBe(2);
    expect(before).toEqual(initialState());
  });

  test("知っているレシピは、おいしそうな料理になる", () => {
    const known = { ...initialState(), knownRecipes: ["cafe_latte"] };
    const { dish, discovered } = cookOk(known, [2, 1]);

    expect(discovered).toBe(false);
    expect(dish.prefix).toBe("おいしそうな");
    expect(dish.price).toBe(180);
  });

  test("知っているレシピで材料のレア度の合計が6以上なら、とびきりの料理になる", () => {
    const known = { ...initialState(), knownRecipes: ["honey_toast"] };
    const { dish } = cookOk(known, [4, 5, 3]);

    expect(dish.prefix).toBe("とびきりの");
    expect(dish.price).toBe(400);
    expect(dish.makers).toEqual(["あおい", "そら"]);
  });

  test("どのレシピにも合わなければ、材料を使ってふしぎな料理になる", () => {
    const { state, dish, discovered } = cookOk(initialState(), [3, 4]);

    expect(discovered).toBe(false);
    expect(dish).toMatchObject({ recipeId: null, name: "ふしぎな料理", category: null, tier: 0, price: 30 });
    expect(state.usedDeliveries).toEqual([3, 4]);
    expect(state.knownRecipes).toEqual([]);
  });

  test("道具が要るレシピは、道具がないと作れない", () => {
    expect(cook(initialState(), deliveries, [6, 1, 7]).ok).toBe(false);
    expect(cookOk({ ...initialState(), tools: ["frying_pan"] }, [6, 1, 7]).dish.recipeId).toBe("pancake");
  });

  test.each([
    ["1つだけ", [1]],
    ["4つ", [1, 2, 3, 4]],
    ["届いていない材料", [1, 99]],
    ["使った材料", [5, 2]],
    ["同じ材料を2回", [1, 1]],
  ])("%s を選ぶと作れない", (_, ids) => {
    const state = { ...initialState(), usedDeliveries: [5] };
    const result = cook(state, deliveries, ids);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).not.toBe("");
  });
});
