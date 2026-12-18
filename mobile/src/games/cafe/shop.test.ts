import { describe, expect, test } from "bun:test";
import { buyHint, buyRecipe, buyTool } from "./shop";
import { initialState, type GameState } from "./state";

const withMoney = (money: number, changes: Partial<GameState> = {}): GameState => ({
  ...initialState(),
  money,
  ...changes,
});

describe("buyRecipe", () => {
  test("ランク×150で買えて、レシピを覚える", () => {
    const result = buyRecipe(withMoney(500), "pancake");

    expect(result).toEqual({ ok: true, state: withMoney(200, { knownRecipes: ["pancake"] }) });
  });

  test.each([
    ["知っているレシピ", withMoney(500, { knownRecipes: ["pancake"] }), "pancake"],
    ["お金が足りない", withMoney(299), "pancake"],
    ["ないレシピ", withMoney(500), "ramen"],
  ])("%s は買えない", (_, state, recipeId) => {
    expect(buyRecipe(state, recipeId).ok).toBe(false);
  });
});

describe("buyHint", () => {
  test("50で材料を1つ明かす", () => {
    const result = buyHint(withMoney(100, { hints: { pancake: 1 } }), "pancake");

    expect(result).toEqual({ ok: true, state: withMoney(50, { hints: { pancake: 2 } }) });
  });

  test.each([
    ["知っているレシピ", withMoney(100, { knownRecipes: ["pancake"] })],
    ["材料をもう全部明かしたレシピ", withMoney(100, { hints: { pancake: 3 } })],
    ["お金が足りない", withMoney(49)],
  ])("%s のヒントは買えない", (_, state) => {
    expect(buyHint(state, "pancake").ok).toBe(false);
  });
});

describe("buyTool", () => {
  test("道具の値段で買えて、道具が増える", () => {
    const result = buyTool(withMoney(300), "frying_pan");

    expect(result).toEqual({ ok: true, state: withMoney(0, { tools: ["frying_pan"] }) });
  });

  test.each([
    ["持っている道具", withMoney(1000, { tools: ["oven"] }), "oven"],
    ["お金が足りない", withMoney(799), "oven"],
    ["ない道具", withMoney(1000), "blender"],
  ])("%s は買えない", (_, state, toolId) => {
    expect(buyTool(state, toolId).ok).toBe(false);
  });
});
