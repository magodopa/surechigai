import type { Delivery } from "../../api";
import { displayName } from "../../format";
import { Avatar } from "../../pixel/Avatar";
import { Sprite } from "../../pixel/Sprite";
import { CafeScene } from "./CafeScene";
import { groupByPerson } from "./groups";
import { IngredientTag } from "./IngredientTag";
import { INGREDIENT_SPRITES, PARCEL, WINDOW_CLOUD } from "./sprites";

const VISITORS_IN_SCENE = 3;
const MAX_RARITY = 3;
const SHELF_JARS = ["honey", "coffee_bean", "milk"];

interface Props {
  money: number;
  /** まだ使っていない材料 */
  items: Delivery[];
  onKitchen: () => void;
}

export function DeliveriesScreen({ money, items, onKitchen }: Props) {
  const people = groupByPerson(items);
  const visitors = people.slice(0, VISITORS_IN_SCENE);
  const label =
    visitors.length > 0
      ? `お店のカウンターに${visitors.length}人がおとどけものを持ってきている`
      : "だれもいない、静かなお店のカウンター";

  return (
    <>
      <CafeScene label={label} money={money}>
        <div className="cafe-shelf">
          {SHELF_JARS.map((id) => (
            <Sprite key={id} {...INGREDIENT_SPRITES[id]} scale={2} />
          ))}
        </div>
        <div className="cafe-window cafe-window--wide">
          <Sprite {...WINDOW_CLOUD} scale={2} className="cafe-window__cloud" />
        </div>
        <div className="cafe-window-sill" />
        <div className="cafe-visitors">
          {visitors.map((person) => (
            <div key={person.fromId} className="cafe-visitor">
              <Avatar publicKey={person.fromId} scale={2} crop="bust" />
              <Sprite {...PARCEL} scale={3} className="cafe-visitor__parcel" />
            </div>
          ))}
        </div>
      </CafeScene>

      <div className="cafe-panel">
        <h2 className="cafe-title">おとどけもの</h2>
        <p className="cafe-sub">冷蔵庫に材料が {items.length}こあります</p>

        {people.length === 0 ? (
          <p className="cafe-empty">まだ材料が届いていません。すれちがうと、相手が材料を届けてくれます</p>
        ) : (
          <ul className="cafe-list">
            {people.map((person) => (
              <li key={person.fromId} className="cafe-person">
                <Avatar publicKey={person.fromId} scale={2} crop="bust" />
                <div className="cafe-person__body">
                  <span className="cafe-person__name">{displayName(person.name)}</span>
                  <div className="cafe-tags">
                    {person.deliveries.map((delivery) => (
                      <IngredientTag key={delivery.id} ingredient={delivery.ingredient} />
                    ))}
                  </div>
                </div>
                <span className="cafe-stars" aria-label={`めずらしさ ${person.rarity}`}>
                  {"★".repeat(person.rarity) + "☆".repeat(MAX_RARITY - person.rarity)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="cafe-actions">
          <button className="px-button cafe-button--primary" onClick={onKitchen}>
            キッチンへ
          </button>
        </div>
      </div>
    </>
  );
}
