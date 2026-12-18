import type { HistoryItem } from "../api";
import { displayName, seenAt } from "../format";
import { Avatar } from "../pixel/Avatar";

/** すれ違った人の一覧。最後にすれ違った順 */
export function PeopleScreen({ encounters, onSelect }: { encounters: HistoryItem[]; onSelect: (e: HistoryItem) => void }) {
  return (
    <section className="screen screen--paper" aria-label="みんな">
      <h1 className="screen-title">
        みんな <small>{encounters.length}人</small>
      </h1>
      {encounters.length === 0 ? (
        <p className="empty">まだ誰ともすれちがっていません。すれちがい通信をオンにして、キャンパスを歩いてみましょう。</p>
      ) : (
        <ul className="people">
          {encounters.map((e) => (
            <li key={e.id}>
              <button className="person" onClick={() => onSelect(e)}>
                <Avatar publicKey={e.id} scale={2} crop="bust" />
                <span className="person__text">
                  <span className="person__name">{displayName(e.name)}</span>
                  {e.message && <span className="person__message">{e.message}</span>}
                </span>
                <span className="person__meta">
                  <span>{seenAt(e.last_seen_secs)}</span>
                  <span className="count">{e.count}回</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
