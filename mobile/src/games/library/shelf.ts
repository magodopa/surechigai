// 棚の絵の状態。見た目だけのもので、保存しない

export const ROWS = 5;
export const COLS = 14;
export const BOOKS = ROWS * COLS;

export type Side = "front" | "back";

/**
 * front は左上から、back は右下から取られた冊数。fromFront / fromBack は、
 * 最後に取ったとき抜き始めた絵の本の番号(その本から、抜ける動きを付ける)
 */
export type Shelf = { no: number; unit: number; front: number; back: number; fromFront: number; fromBack: number };

export const newShelf = (no: number, unit: number): Shelf => ({ no, unit, front: 0, back: 0, fromFront: 0, fromBack: 0 });

/** 絵の1冊が表す冊数。1・2・5・10・20・50… のうち、1タップの冊数を超えない一番大きい数 */
export function unitFor(perTap: number) {
  const whole = Math.max(1, Math.floor(perTap + 1e-9));
  const digit = 10 ** Math.floor(Math.log10(whole) + 1e-9);
  return (whole >= 5 * digit ? 5 : whole >= 2 * digit ? 2 : 1) * digit;
}

/** n 冊のうち整数の分だけ返し、端数は key ごとに次の回へ持ち越す。浮かぶ数と棚から減る数をそろえるため */
export function wholeBooks(carry: Map<string, number>, key: string, n: number) {
  const total = (carry.get(key) ?? 0) + n;
  const whole = Math.floor(total + 1e-9);
  carry.set(key, total - whole);
  return whole;
}

/** 棚に残っている冊数 */
export const remaining = (shelf: Shelf) => BOOKS * shelf.unit - shelf.front - shelf.back;

/** 取られて、絵から消えた本の数 */
export const goneFront = (shelf: Shelf) => Math.floor(shelf.front / shelf.unit);
export const goneBack = (shelf: Shelf) => Math.floor(shelf.back / shelf.unit);

/**
 * side から n 冊取る。取り始めた本の場所(左上から数えた番号)も返す。
 * 棚が空になるときは、いまの棚を emptied で返し、余った分を次の棚(絵の1冊は nextUnit 冊)から取る
 */
export function take(shelf: Shelf, side: Side, n: number, nextUnit: number) {
  const total = BOOKS * shelf.unit;
  const used = shelf.front + shelf.back + n;
  if (used < total) {
    const from = Math.floor(shelf[side] / shelf.unit);
    const next: Shelf =
      side === "front"
        ? { ...shelf, front: shelf.front + n, fromFront: from }
        : { ...shelf, back: shelf.back + n, fromBack: from };
    return { shelf: next, emptied: undefined, book: side === "front" ? Math.min(BOOKS - 1, from) : BOOKS - 1 - Math.min(BOOKS - 1, from) };
  }
  const left = (used - total) % (BOOKS * nextUnit);
  const fresh = newShelf(shelf.no + 1, nextUnit);
  return {
    shelf: side === "front" ? { ...fresh, front: left } : { ...fresh, back: left },
    emptied: shelf,
    book: side === "front" ? 0 : BOOKS - 1,
  };
}

const COLORS = ["var(--pink)", "var(--blue)", "var(--yellow)", "var(--mint)", "var(--orange)", "var(--grass)"];

/** 棚 no の book 番目の本の色。取った本が手元へ飛ぶときも、同じ色にする */
export const bookColor = (book: number, no: number) => COLORS[(book * 5 + no) % COLORS.length];

/** 棚 no の book 番目の本の高さ(段の高さに対する %) */
export const bookHeight = (book: number, no: number) => 56 + ((book * 7 + no * 3) % 5) * 5;
