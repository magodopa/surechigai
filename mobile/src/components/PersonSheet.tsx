import { useEffect, useRef } from "react";
import type { HistoryItem } from "../api";
import { displayName, seenAt } from "../format";
import { Avatar } from "../pixel/Avatar";

/** すれ違った人1人のくわしい情報。画面の下からせり上がる */
export function PersonSheet({ person, onClose }: { person: HistoryItem | undefined; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (person && !dialog.open) dialog.showModal();
    if (!person && dialog.open) dialog.close();
  }, [person]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {person && (
        <div className="sheet__body">
          <Avatar publicKey={person.id} scale={2} bob />
          <h2>{displayName(person.name)}</h2>
          {person.message && <p className="bubble">{person.message}</p>}
          <dl className="stats">
            <div>
              <dt>回数</dt>
              <dd>{person.count}回</dd>
            </div>
            <div>
              <dt>さいご</dt>
              <dd>{seenAt(person.last_seen_secs)}</dd>
            </div>
          </dl>
          <button className="px-button" onClick={onClose}>
            とじる
          </button>
        </div>
      )}
    </dialog>
  );
}
