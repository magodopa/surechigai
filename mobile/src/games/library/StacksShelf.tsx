import "./StacksShelf.css";
import { memo } from "react";
import { BOOKS, bookColor, bookHeight, COLS, goneBack, goneFront, ROWS, type Shelf } from "./shelf";

/** gone は棚から消えた本、pulled は引き抜かれていく本 */
type Look = "" | "gone" | "pulled";

const Book = memo(function Book({ book, no, look }: { book: number; no: number; look: Look }) {
  return (
    <i
      className={`library-stacks__book${look && ` library-stacks__book--${look}`}`}
      style={{ height: `${bookHeight(book, no)}%`, background: bookColor(book, no) }}
    />
  );
});

/** flow: 空になって左へ流れていく棚は "out"、そのあと右から入ってくる棚は "in" */
export const StacksShelf = memo(function StacksShelf({
  shelf,
  flow,
}: {
  shelf: Shelf;
  flow?: "in" | "out";
}) {
  const front = goneFront(shelf);
  const back = goneBack(shelf);
  const lookOf = (book: number): Look => {
    // 流れていく棚は、残りの本をすべて引き抜く
    if (book < front) return flow === "out" || book < shelf.fromFront ? "gone" : "pulled";
    const fromBack = BOOKS - 1 - book;
    if (fromBack < back) return flow === "out" || fromBack < shelf.fromBack ? "gone" : "pulled";
    return flow === "out" ? "pulled" : "";
  };

  return (
    <div className={`library-stacks__case${flow ? ` library-stacks__case--${flow}` : ""}`}>
      {Array.from({ length: ROWS }, (_, row) => (
        <div key={row} className="library-stacks__row">
          {Array.from({ length: COLS }, (_, col) => {
            const book = row * COLS + col;
            return <Book key={col} book={book} no={shelf.no} look={lookOf(book)} />;
          })}
        </div>
      ))}
    </div>
  );
});
