import { Avatar } from "../../pixel/Avatar";
import { displayName } from "../../format";
import { GENRE_COLORS, GENRE_NAMES, formatDuration, formatRate } from "./text";
import type { Helper, LibraryState } from "./types";
import "./HelpersTab.css";

interface Props {
  state: LibraryState;
}

function HelperRow({ helper }: { helper: Helper }) {
  const here = helper.leaves_in_secs !== null;
  const books = helper.matching_books + helper.other_books;
  return (
    <li className={`library-helpers__row ${here ? "" : "library-helpers__row--away"}`}>
      <span className="library-helpers__avatar">
        <Avatar publicKey={helper.id} crop="bust" />
      </span>
      <div className="library-helpers__main">
        <div className="library-helpers__line">
          <span className="library-helpers__name">{displayName(helper.name)}</span>
          <span className="library-helpers__genre" style={{ background: GENRE_COLORS[helper.genre] }}>
            {GENRE_NAMES[helper.genre]}
          </span>
        </div>
        <div className="library-helpers__line library-helpers__sub">
          <span className="library-helpers__stars">★{helper.stars}</span>
          {helper.meets_to_next_star !== null && (
            <span>
              ★{helper.stars + 1}まで あと{helper.meets_to_next_star}回
            </span>
          )}
        </div>
        {helper.leaves_in_secs !== null ? (
          <>
            <div className="library-helpers__line">
              <span>毎秒 {formatRate(helper.per_sec)} 冊</span>
              {books > 0 && <span className="library-helpers__sub">本 {books}冊</span>}
            </div>
            <div className="library-helpers__sub">帰るまで {formatDuration(helper.leaves_in_secs)}</div>
          </>
        ) : (
          <div className="library-helpers__sub">帰った ・ また会うと来る</div>
        )}
      </div>
    </li>
  );
}

/** 手伝いの人の一覧 */
export function HelpersTab({ state }: Props) {
  const { helpers } = state;
  const anyHere = helpers.some((h) => h.leaves_in_secs !== null);
  return (
    <div className="library-helpers">
      {!anyHere && (
        <div className="library-helpers__empty">
          {helpers.length === 0 ? "すれちがった人が手伝いに来る" : "すれちがうと、また手伝いに来る"}
        </div>
      )}
      <ul className="library-helpers__list">
        {helpers.map((h) => (
          <HelperRow key={h.id} helper={h} />
        ))}
      </ul>
    </div>
  );
}
