import "./cooking.css";
import { Sprite } from "../../pixel/Sprite";
import { qualityOf, type Quality } from "./kitchen";
import { dishSprite, INGREDIENT_SPRITES, LID, POT, SMOKE, SPARKLE, STEAM } from "./sprites";
import type { Dish } from "./state";

/** なべを見せておく時間。出来が良いほど長くためる */
export const COOKING_MS: Record<Quality, number> = { mystery: 1600, plain: 1600, nice: 2000, best: 2800 };

const DROP_INTERVAL_MS = 160;

/** なべに材料が入って揺れる。ふたの下からもれる光で、出来を先に少しだけ見せる */
export function CookingPot({ quality, ingredients }: { quality: Quality; ingredients: string[] }) {
  return (
    <div className={`cafe-cook cafe-cook--${quality}`}>
      <div className="cafe-cook__glow" />
      {ingredients.map((ingredient, i) => (
        <Sprite
          key={i}
          {...INGREDIENT_SPRITES[ingredient]}
          scale={3}
          className="cafe-cook__drop"
          style={{ animationDelay: `${i * DROP_INTERVAL_MS}ms` }}
        />
      ))}
      <div className="cafe-cook__pot">
        <Sprite {...LID} scale={5} className="cafe-cook__lid" />
        <Sprite {...POT} scale={5} />
      </div>
    </div>
  );
}

export function RevealedDish({ dish }: { dish: Dish }) {
  const quality = qualityOf(dish);
  return (
    <div className={`cafe-reveal cafe-reveal--${quality}`}>
      <div className="cafe-reveal__rays" />
      <div className="cafe-dish">
        <Sprite {...STEAM} scale={6} className="cafe-steam" />
        <Sprite {...dishSprite(dish.category)} scale={6} className="cafe-reveal__dish" />
      </div>
      {quality === "mystery" && <Puffs />}
      {(quality === "nice" || quality === "best") && <Sparkles />}
    </div>
  );
}

const Puffs = () => [1, 2, 3].map((i) => <Sprite key={i} {...SMOKE} scale={5} className="cafe-reveal__puff" />);
const Sparkles = () => [1, 2, 3, 4].map((i) => <Sprite key={i} {...SPARKLE} scale={4} className="cafe-reveal__sparkle" />);
