import { describe, expect, test } from "bun:test";
import { INGREDIENTS, RECIPES, SETS, TOOLS } from "./catalog";

describe("catalog", () => {
  test("レシピの材料と道具は、どれもカタログにある", () => {
    for (const recipe of RECIPES) {
      for (const ingredient of recipe.ingredients) expect(INGREDIENTS[ingredient]).toBeDefined();
      if (recipe.tool) expect(TOOLS[recipe.tool]).toBeDefined();
    }
  });

  test("材料の組み合わせが同じレシピはない", () => {
    const keys = RECIPES.map((recipe) => [...recipe.ingredients].sort().join(","));
    expect(new Set(keys).size).toBe(RECIPES.length);
  });

  test("よく届く材料は、どれも道具なしで2つ組み合わせれば料理になる", () => {
    const simple = RECIPES.filter((recipe) => !recipe.tool && recipe.ingredients.length === 2);
    const usable = new Set(simple.flatMap((recipe) => recipe.ingredients));
    const common = Object.keys(INGREDIENTS).filter((id) => INGREDIENTS[id].rarity < 3);

    expect(common.filter((id) => !usable.has(id))).toEqual([]);
  });

  test("セットが指すレシピは、どれもある", () => {
    const recipeIds = RECIPES.map((recipe) => recipe.id);
    for (const slot of SETS.flatMap((set) => set.slots)) {
      if ("recipeId" in slot) expect(recipeIds).toContain(slot.recipeId);
    }
  });
});
