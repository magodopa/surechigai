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

  test("セットが指すレシピは、どれもある", () => {
    const recipeIds = RECIPES.map((recipe) => recipe.id);
    for (const slot of SETS.flatMap((set) => set.slots)) {
      if ("recipeId" in slot) expect(recipeIds).toContain(slot.recipeId);
    }
  });
});
