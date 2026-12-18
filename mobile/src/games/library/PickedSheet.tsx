import "./PickedSheet.css";
import { useEffect, useRef, useState } from "react";
import { displayName } from "../../format";
import { Avatar } from "../../pixel/Avatar";
import { GENRE_COLORS, GENRE_NAMES, SERIES_TITLES, VOLUMES_PER_SERIES, formatRate, genreOf } from "./text";
import type { LibraryState, PickedBook } from "./types";
import type { LibraryActions } from "./useLibrary";

interface Props {
  state: LibraryState;
  actions: LibraryActions;
  onClose: () => void;
}

const VOLUMES = Array.from({ length: VOLUMES_PER_SERIES }, (_, i) => i + 1);

/** 選んだ結果。選んだ時点の本で作る(選ぶと picked の先頭が次の本に変わるため) */
type Result = { title: string; sub: string };

/** 拾った本を1冊ずつ、本棚に入れるか手伝いの人に渡すか選ぶ画面 */
export function PickedSheet({ state, actions, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const book = state.picked[0];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // 画面が変わるたびに、押していたボタンが消えるので、フォーカスを見出しに戻す
  useEffect(() => titleRef.current?.focus(), [result]);

  // 最後の1冊の結果を見終えたら閉じる
  useEffect(() => {
    if (!book && !result) onClose();
  }, [book, result, onClose]);

  const choose = async (act: () => Promise<boolean>, done: Result) => {
    if (busy) return;
    setBusy(true);
    if (await act()) setResult(done);
    else onClose(); // 失敗の文は、下の画面に出る
    setBusy(false);
  };

  const series = book ? SERIES_TITLES[book.series] : "";
  const genre = book ? genreOf(book) : "literature";
  const here = book
    ? book.gives
        .map((give) => ({ give, helper: state.helpers.find((h) => h.id === give.helper_id) }))
        // 専門が同じ人を先に並べる。sort は順序を保つので、その中は元の順
        .sort((a, b) => Number(b.helper?.genre === genre) - Number(a.helper?.genre === genre))
    : [];

  const shelve = (b: PickedBook) =>
    choose(() => actions.shelve(b), {
      title: "本棚に入れた",
      sub:
        b.left_after_shelving === 0
          ? `「${series}」がそろった! ずっと速さ +20%`
          : `「${series}」は あと ${b.left_after_shelving} 巻でそろう`,
    });

  return (
    <dialog
      ref={dialogRef}
      className="sheet library-picked"
      aria-labelledby="library-picked-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <header className="library-picked__header">
        <h2 id="library-picked-title" ref={titleRef} tabIndex={-1}>
          拾った本 {state.picked.length}冊
        </h2>
        <button className="px-button library-picked__later" onClick={onClose}>
          あとで決める
        </button>
      </header>
      {result ? (
        <div className="library-picked__scroll">
          <div className="library-picked__result" role="status">
            <p className="library-picked__result-title">{result.title}</p>
            <p>{result.sub}</p>
            <button
              className="px-button px-button--primary library-picked__next"
              onClick={() => setResult(null)}
            >
              {book ? "次の本へ" : "書庫に戻る"}
            </button>
          </div>
        </div>
      ) : (
        book && (
          <>
            <div className="library-picked__fixed">
              <div className="library-picked__book">
                <div
                  className="library-picked__cover"
                  aria-hidden="true"
                  style={{ background: GENRE_COLORS[genre] }}
                />
                <div className="library-picked__book-text">
                  <p className="library-picked__series">「{series}」</p>
                  <p>
                    <span className="library-picked__genre" style={{ background: GENRE_COLORS[genre] }}>
                      {GENRE_NAMES[genre]}
                    </span>{" "}
                    {book.volume}巻
                  </p>
                </div>
              </div>
              <section className="library-picked__card">
                <h3>本棚に入れる</h3>
                <div className="library-picked__slots">
                  {VOLUMES.map((v) => {
                    const owned = state.shelf.some((s) => s.series === book.series && s.volume === v);
                    const isThis = v === book.volume && !book.on_shelf;
                    return (
                      <div
                        key={v}
                        className={`library-picked__slot ${isThis ? "library-picked__slot--this" : ""} ${owned ? "library-picked__slot--owned" : ""}`}
                        style={owned ? { background: GENRE_COLORS[genre] } : undefined}
                      >
                        {isThis ? "ここ" : owned ? v : ""}
                      </div>
                    );
                  })}
                </div>
                <p className="library-picked__note">
                  {book.on_shelf
                    ? `この巻は、もう本棚にある${here.length > 0 ? "。手伝いの人に渡そう" : ""}`
                    : book.left_after_shelving === 0
                      ? "入れると、シリーズがそろう! ずっと速さ +20%"
                      : `入れると、そろうまで あと ${book.left_after_shelving} 巻`}
                </p>
                <button
                  className="px-button library-picked__shelve"
                  disabled={book.on_shelf || busy}
                  onClick={() => shelve(book)}
                >
                  {book.on_shelf ? "もう本棚にある巻" : "本棚に入れる"}
                </button>
              </section>
              <h3 className="library-picked__give-title">手伝いの人に渡す</h3>
            </div>
            <ul className="library-picked__helpers">
              {here.length === 0 && <li className="library-picked__none">いま手伝いの人がいない</li>}
              {here.map(({ give, helper }) => {
                if (!helper) return null;
                const match = helper.genre === genre;
                const name = displayName(helper.name);
                return (
                  <li key={helper.id} className="library-picked__helper">
                    <span className="library-picked__avatar">
                      <Avatar publicKey={helper.id} crop="bust" />
                    </span>
                    <div className="library-picked__helper-text">
                      <p className="library-picked__name">{name}</p>
                      <p>
                        <span className="library-picked__genre" style={{ background: GENRE_COLORS[helper.genre] }}>
                          {GENRE_NAMES[helper.genre]}
                        </span>{" "}
                        ★{helper.stars}
                        {match && <span className="library-picked__match"> よく効く</span>}
                      </p>
                      <p>
                        毎秒 {formatRate(helper.per_sec)} → <b>{formatRate(give.per_sec)}</b> 冊
                      </p>
                    </div>
                    <button
                      className="px-button library-picked__give"
                      style={match ? { background: "var(--yellow)" } : undefined}
                      disabled={busy}
                      aria-label={`${name}に渡す`}
                      onClick={() =>
                        choose(() => actions.give(book, helper.id), {
                          title: `${name} さんに渡した`,
                          sub: `${match ? "専門の本なので、よく効いた。" : "少し速くなった。"} 毎秒 ${formatRate(helper.per_sec)} → ${formatRate(give.per_sec)} 冊`,
                        })
                      }
                    >
                      渡す
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )
      )}
    </dialog>
  );
}
