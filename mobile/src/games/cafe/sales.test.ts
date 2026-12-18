import { describe, expect, test } from "bun:test";
import type { Delivery } from "../../api";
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

const delivery = (id: number, from_name: string): Delivery => ({
  id,
  from_id: `id-${from_name}`,
  from_name,
  ingredient: "milk",
  received_at_secs: id,
});

/** くじの値を順に返す。順番は、お客さんの数、そのあと1人ごとに「1品目、2品頼むか、2品目」 */
const rolls = (...values: number[]) => () => {
  if (values.length === 0) throw new Error("くじの値が足りない");
  return values.shift()!;
};
const THREE_CUSTOMERS = 0;
const FIVE_CUSTOMERS = 0.99;
const FIRST = 0;
const LAST = 0.99;
const ONE_DISH = 0.99;
const TWO_DISHES = 0;

const sell = (shelf: Dish[], random: () => number, deliveries: Delivery[] = []) =>
  openShop({ ...initialState(), shelf }, deliveries, null, random);

describe("openShop", () => {
  test("1人1品なら、その値段で売れて、残りは半額で売れる", () => {
    const before = { ...initialState(), shelf: [dish(1, "cafe_latte"), dish(2, "toast")] };
    const random = rolls(THREE_CUSTOMERS, FIRST, ONE_DISH, FIRST, ONE_DISH, LAST, ONE_DISH);
    const { state, receipt } = openShop(before, [], null, random);

    expect(receipt.orders.map((order) => order.dishes.map((d) => d.name))).toEqual([
      ["カフェラテ"],
      ["カフェラテ"],
      ["バタートースト"],
    ]);
    expect(receipt.orders.map((order) => order.total)).toEqual([120, 120, 100]);
    expect(receipt.leftovers).toEqual([
      { dish: before.shelf[0], count: 1, total: 60 },
      { dish: before.shelf[1], count: 2, total: 100 },
    ]);
    expect(receipt.total).toBe(340 + 160);
    expect(state.money).toBe(300 + 500);
    expect(state.shelf).toEqual([]);
    expect(before.shelf).toHaveLength(2);
  });

  test("1人の注文でセットがそろうと、いちばん高い倍率が付く", () => {
    const random = rolls(THREE_CUSTOMERS, ...Array(3).fill([FIRST, TWO_DISHES, FIRST]).flat());
    const { receipt } = sell([dish(1, "cafe_latte"), dish(2, "toast")], random);

    expect(receipt.orders[0].set).toEqual({ name: "モーニングセット", multiplier: 1.5 });
    expect(receipt.orders[0].total).toBe(330);
    expect(receipt.leftovers).toEqual([]);
  });

  test("そろわない2品には、セットが付かない", () => {
    const random = rolls(THREE_CUSTOMERS, ...Array(3).fill([FIRST, TWO_DISHES, FIRST]).flat());
    const { receipt } = sell([dish(1, "cafe_latte"), dish(2, "milk_tea")], random);

    expect(receipt.orders[0]).toMatchObject({ set: null, total: 240 });
  });

  test("同じ種類の料理しかなければ、1品だけ注文する", () => {
    const random = rolls(THREE_CUSTOMERS, FIRST, TWO_DISHES, FIRST, TWO_DISHES, FIRST, TWO_DISHES);
    const { receipt } = sell([dish(1, "cafe_latte"), dish(2, "cafe_latte")], random);

    expect(receipt.orders.map((order) => order.dishes.length)).toEqual([1, 1, 1]);
  });

  test("売り切れたら、そこで営業が終わる", () => {
    const random = rolls(FIVE_CUSTOMERS, FIRST, ONE_DISH, FIRST, ONE_DISH, FIRST, ONE_DISH);
    const { receipt } = sell([dish(1, "cafe_latte")], random);

    expect(receipt.orders).toHaveLength(3);
    expect(receipt.leftovers).toEqual([]);
  });

  test("最近すれ違った人から順に来て、足りない分は旅のお客さんが来る", () => {
    const random = rolls(THREE_CUSTOMERS, ...Array(3).fill([FIRST, ONE_DISH]).flat());
    const { receipt } = sell([dish(1, "cafe_latte")], random, [delivery(1, "そら"), delivery(2, "みお")]);

    expect(receipt.orders.map((order) => order.customer.name)).toEqual(["みお", "そら", "旅のお客さん"]);
  });

  test("手伝う人がいるとお客さんが増え、その人はお客さんにならずに手伝った回数が増える", () => {
    const deliveries = [delivery(1, "そら"), delivery(2, "みお")];
    const helper = { id: "id-みお", name: "みお", extraCustomers: 1 };
    const random = rolls(THREE_CUSTOMERS, ...Array(4).fill([FIRST, ONE_DISH]).flat());
    const shelf = [dish(1, "cafe_latte"), dish(2, "toast")];
    const { state, receipt } = openShop({ ...initialState(), shelf }, deliveries, helper, random);

    expect(receipt.helper).toEqual(helper);
    expect(receipt.orders.map((order) => order.customer.name)).toEqual(["そら", "旅のお客さん", "旅のお客さん", "旅のお客さん"]);
    expect(state.helped).toEqual({ "id-みお": 1 });
  });
});
