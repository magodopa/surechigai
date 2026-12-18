import { describe, expect, test } from "bun:test";
import type { Delivery } from "../../api";
import { groupByIngredient, groupByPerson, recentPeople } from "./groups";

const delivery = (id: number, ingredient: string, from_id: string): Delivery => ({
  id,
  from_id,
  from_name: `name-${from_id}`,
  ingredient,
  received_at_secs: 1_700_000_000 + id,
});

describe("groupByPerson", () => {
  test("届けてくれた人ごとに、最初に届いた順でまとめる", () => {
    const groups = groupByPerson([delivery(1, "milk", "a"), delivery(2, "egg", "b"), delivery(3, "bread", "a")]);

    expect(groups.map((g) => [g.fromId, g.name, g.deliveries.map((d) => d.id)])).toEqual([
      ["a", "name-a", [1, 3]],
      ["b", "name-b", [2]],
    ]);
  });

  test("その人が届けた材料のうち、いちばん高いめずらしさを持つ", () => {
    const [group] = groupByPerson([delivery(1, "milk", "a"), delivery(2, "honey", "a"), delivery(3, "egg", "a")]);

    expect(group.rarity).toBe(3);
  });

  test("材料がなければ空", () => {
    expect(groupByPerson([])).toEqual([]);
  });
});

describe("groupByIngredient", () => {
  test("材料ごとにまとめ、材料の一覧と同じ順に並べる", () => {
    const groups = groupByIngredient([
      delivery(1, "honey", "a"),
      delivery(2, "milk", "b"),
      delivery(3, "coffee_bean", "a"),
      delivery(4, "milk", "a"),
    ]);

    expect(groups.map((g) => [g.ingredient, g.deliveries.map((d) => d.id)])).toEqual([
      ["coffee_bean", [3]],
      ["milk", [2, 4]],
      ["honey", [1]],
    ]);
  });
});

describe("recentPeople", () => {
  test("最近届けてくれた人から、同じ人は1回だけ、決まった人数まで選ぶ", () => {
    const deliveries = [
      { ...delivery(1, "milk", "a"), received_at_secs: 10 },
      { ...delivery(2, "egg", "b"), received_at_secs: 40 },
      { ...delivery(3, "bread", "c"), received_at_secs: 20 },
      { ...delivery(4, "honey", "b"), received_at_secs: 30 },
      { ...delivery(5, "sugar", "d"), received_at_secs: 5 },
    ];

    expect(recentPeople(deliveries, 3)).toEqual([
      { id: "b", name: "name-b" },
      { id: "c", name: "name-c" },
      { id: "a", name: "name-a" },
    ]);
  });
});
