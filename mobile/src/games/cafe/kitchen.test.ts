import { describe, expect, test } from "bun:test";
import { cook, pantry, qualityOf } from "./kitchen";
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

const cookOk = (state: GameState, ids: number[], random?: () => number) => {
  const result = cook(state, deliveries, ids, random);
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

  // カフェラテは普通の材料だけなので、とびきり15%、おいしそう55%、普通30%
  test.each([
    [0.14, "とびきりの", 240],
    [0.15, "おいしそうな", 180],
    [0.69, "おいしそうな", 180],
    [0.7, null, 120],
  ])("知っているレシピの出来は、くじの値で決まる(%d)", (roll, prefix, price) => {
    const known = { ...initialState(), knownRecipes: ["cafe_latte"] };
    const { dish, discovered } = cookOk(known, [2, 1], () => roll);

    expect(discovered).toBe(false);
    expect(dish).toMatchObject({ prefix, price });
  });

  test("めずらしい材料を使うほど、とびきりの料理になりやすい", () => {
    const known = { ...initialState(), knownRecipes: ["honey_toast"] };

    expect(cookOk(known, [4, 5, 3], () => 0.29).dish.prefix).toBe("とびきりの");
    expect(cookOk(known, [4, 5, 3], () => 0.31).dish.prefix).toBe("おいしそうな");
    expect(cookOk(known, [4, 5, 3], () => 0.86).dish.prefix).toBe(null);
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

describe("qualityOf", () => {
  test("料理の出来を、ふしぎ・普通・おいしそう・とびきりに分ける", () => {
    const known = { ...initialState(), knownRecipes: ["cafe_latte"] };

    expect(qualityOf(cookOk(known, [3, 4]).dish)).toBe("mystery");
    expect(qualityOf(cookOk(known, [1, 2], () => 0.99).dish)).toBe("plain");
    expect(qualityOf(cookOk(known, [1, 2], () => 0.5).dish)).toBe("nice");
    expect(qualityOf(cookOk(known, [1, 2], () => 0).dish)).toBe("best");
  });
});
