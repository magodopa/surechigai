import type { ReactNode } from "react";
import { Sprite } from "../../pixel/Sprite";
import { INGREDIENTS } from "./catalog";
import { INGREDIENT_SPRITES } from "./sprites";

const RARE = 3;

export function IngredientTag({ ingredient, children }: { ingredient: string; children?: ReactNode }) {
  const { name, rarity } = INGREDIENTS[ingredient];
  return (
    <span className={`cafe-tag ${rarity === RARE ? "cafe-tag--rare" : ""}`}>
      <Sprite {...INGREDIENT_SPRITES[ingredient]} scale={2} />
      {name}
      {children}
    </span>
  );
}
