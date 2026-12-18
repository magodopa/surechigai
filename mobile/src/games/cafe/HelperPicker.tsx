import { displayName } from "../../format";
import { avatarFor } from "../../pixel/avatarSprite";
import { Sprite } from "../../pixel/Sprite";
import type { Helper } from "./helpers";

interface Props {
  helpers: Helper[];
  selected: Helper | null;
  onSelect: (helper: Helper | null) => void;
}

export function HelperPicker({ helpers, selected, onSelect }: Props) {
  return (
    <section>
      <h3 className="cafe-heading">お手伝い</h3>
      <p className="cafe-soft cafe-helpers__note">1人に頼むと、お客さんが増えます。すれ違うたびに、また1回頼めます</p>
      <div className="cafe-helpers">
        {helpers.map((helper) => {
          const isSelected = helper.id === selected?.id;
          return (
            <button
              key={helper.id}
              className="cafe-helper"
              aria-pressed={isSelected}
              onClick={() => onSelect(isSelected ? null : helper)}
            >
              <Sprite {...avatarFor(helper.id)} scale={2} />
              <span className="cafe-helper__name">{displayName(helper.name)}</span>
              <span>+{helper.extraCustomers}人</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
