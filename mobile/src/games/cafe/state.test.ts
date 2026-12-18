import { describe, expect, test } from "bun:test";
import { initialState, parseState, serializeState, type GameState } from "./state";

const played: GameState = {
  version: 1,
  money: 420,
  knownRecipes: ["cafe_latte"],
  hints: { pancake: 1 },
  tools: ["frying_pan"],
  usedDeliveries: [1, 2],
  shelf: [
    {
      id: 1,
      recipeId: "cafe_latte",
      name: "カフェラテ",
      prefix: null,
      category: "drink",
      tier: 1,
      price: 120,
      makers: ["あおい"],
    },
    {
      id: 2,
      recipeId: null,
      name: "ふしぎな料理",
      prefix: null,
      category: null,
      tier: 0,
      price: 30,
      makers: ["そら"],
    },
  ],
  nextDishId: 3,
  helped: { "id-そら": 1 },
};

describe("parseState", () => {
  test("保存がなければ、はじめの状態になる", () => {
    expect(parseState(null)).toEqual({
      version: 1,
      money: 300,
      knownRecipes: [],
      hints: {},
      tools: [],
      usedDeliveries: [],
      shelf: [],
      nextDishId: 1,
      helped: {},
    });
    expect(parseState(null)).toEqual(initialState());
  });

  test("保存した状態をそのまま読み戻せる", () => {
    expect(parseState(serializeState(played))).toEqual(played);
  });

  test.each([
    ["JSON として壊れている", "{"],
    ["version が違う", JSON.stringify({ ...played, version: 2 })],
    ["お金が数でない", JSON.stringify({ ...played, money: "420" })],
    ["ヒントの値が数でない", JSON.stringify({ ...played, hints: { pancake: "1" } })],
    ["手伝った回数が数でない", JSON.stringify({ ...played, helped: { "id-そら": "1" } })],
    ["棚の料理に作った人がない", JSON.stringify({ ...played, shelf: [{ ...played.shelf[0], makers: undefined }] })],
    ["棚の料理の種類が知らないもの", JSON.stringify({ ...played, shelf: [{ ...played.shelf[0], category: "soup" }] })],
  ])("%s ときは、進み具合を消さずにエラーにする", (_, json) => {
    expect(() => parseState(json)).toThrow("喫茶のデータ");
  });
});
