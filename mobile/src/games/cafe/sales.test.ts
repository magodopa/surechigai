import { describe, expect, test } from "bun:test";
import { RECIPES } from "./catalog";
import { openShop } from "./sales";
import { initialState, type Dish } from "./state";

const dish = (id: number, recipeId: string, price?: number): Dish => {
  const recipe = RECIPES.find((r) => r.id === recipeId)!;
  return {
    id,
    recipeId,
    name: recipe.name,
    prefix: null,
    category: recipe.category,
    tier: recipe.tier,
    price: price ?? recipe.basePrice,
    makers: ["あおい"],
  };
};

const sell = (shelf: Dish[]) => openShop({ ...initialState(), shelf });

describe("openShop", () => {
  test("棚が空なら売上は0", () => {
    const { state, receipt } = sell([]);

    expect(receipt).toEqual({ lines: [], sets: [], total: 0 });
    expect(state.money).toBe(300);
  });

  test("棚の料理をすべて売って、売上をお金に足す", () => {
    const before = { ...initialState(), shelf: [dish(1, "cafe_latte"), dish(2, "milk_tea")] };
    const { state, receipt } = openShop(before);

    expect(receipt.lines).toEqual([
      { dishId: 1, name: "カフェラテ", price: 120 },
      { dishId: 2, name: "ミルクティー", price: 120 },
    ]);
    expect(receipt.total).toBe(240);
    expect(state.money).toBe(540);
    expect(state.shelf).toEqual([]);
    expect(before.shelf).toHaveLength(2);
  });

  test("倍率の高いセットから組む", () => {
    const { receipt } = sell([dish(1, "cafe_latte"), dish(2, "toast")]);

    expect(receipt.sets).toEqual([{ name: "モーニングセット", multiplier: 1.5, dishIds: [1, 2] }]);
    expect(receipt.total).toBe(330);
  });

  test("同じセットなら値段の高い料理を入れる", () => {
    const { receipt } = sell([dish(1, "milk_tea"), dish(2, "cookie"), dish(3, "pancake")]);

    expect(receipt.sets).toEqual([{ name: "ティータイム", multiplier: 1.4, dishIds: [1, 3] }]);
    expect(receipt.total).toBe(676);
  });

  test("1つの料理は1つのセットにしか入らない", () => {
    const { receipt } = sell([dish(1, "cafe_latte"), dish(2, "cafe_latte"), dish(3, "toast"), dish(4, "honey_toast")]);

    expect(receipt.sets).toEqual([
      { name: "モーニングセット", multiplier: 1.5, dishIds: [1, 3] },
      { name: "ドリンクセット", multiplier: 1.2, dishIds: [2, 4] },
    ]);
    expect(receipt.total).toBe(330 + 384);
  });

  test("売上の合計は整数に丸める", () => {
    const { receipt } = sell([dish(1, "milk_tea", 101), dish(2, "toast", 100)]);

    expect(receipt.total).toBe(241);
  });
});
