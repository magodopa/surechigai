import "./StacksTab.css";
import { type CSSProperties, useRef, useState } from "react";
import { Sprite } from "../../pixel/Sprite";
import { useCrowd } from "./crowd";
import { bookColor, COLS, newShelf, remaining, ROWS, type Shelf, type Side, take, unitFor, wholeBooks } from "./shelf";
import { StacksFlights } from "./StacksFlights";
import { Lamp, Trucks } from "./StacksFloorTools";
import { FloorPeople, ShelfPeople } from "./StacksPeople";
import { StacksShelf } from "./StacksShelf";
import { type Point, type Prize, prizeTitle, StacksPrizes } from "./StacksPrizes";
import { formatCount, formatRate, GENRE_COLORS, genreOf } from "./text";
import type { LibraryState, ToolId, Volume } from "./types";
import { useAutoTake } from "./useAutoTake";
import { useDelivery } from "./useDelivery";
import { useLater } from "./useLater";
import type { LibraryActions } from "./useLibrary";
import { useTapQueue } from "./useTapQueue";

interface Props {
  state: LibraryState;
  actions: LibraryActions;
  /** 拾った本を選ぶ画面を開く */
  onOpenPicked: () => void;
}

type Float = { id: number; book: number; lane: number; text: string; bg: string };

const FLOAT_MS = 1_000;
const FLY_MS = 1_500;
const EMPTY_SHELF_MS = 600;
const MAX_FLOATS = 12;
const MAX_FLYING = 4;
const SHOWN_ON_CART = 4;

const CART = ["k.........", "k.........", "k.........", "k.........", "kkkkkkkkkk", "k........k", ".kk....kk.", ".kk....kk."];
const CART_PALETTE = { k: "var(--ink)" };

/** 書庫。棚をタップして本を調べる */
export function StacksTab({ state, actions, onOpenPicked }: Props) {
  const [shelf, setShelf] = useState(() => newShelf(1, unitFor(state.per_tap)));
  const [flowing, setFlowing] = useState<Shelf>();
  const [floats, setFloats] = useState<Float[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [landed, setLanded] = useState(0);
  const [heard, setHeard] = useState("");

  // 台車に見せる本の数。飛んでいる分は、台車に入ってから増やす
  const shown = Math.max(0, state.picked.length - prizes.length);

  const countOf = (id: ToolId) => state.tools.find((tool) => tool.id === id)?.count ?? 0;
  const hasLadder = countOf("ladder") > 0;
  const crowd = useCrowd(state.helpers, hasLadder);

  // 1回の描画の間に何度取っても数えもらさないよう、棚はここが正で、描画用の shelf はその写し
  const latest = useRef({ shelf, state, shown });
  latest.current.state = state;
  latest.current.shown = shown;
  const carry = useRef(new Map<string, number>());
  const seq = useRef(0);
  const lastTapped = useRef(0);
  const flowTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLButtonElement>(null);
  const cartRef = useRef<HTMLSpanElement>(null);
  const later = useLater();
  const { hands, trucks, flights, deliver } = useDelivery(rootRef, crowd, countOf("truck"));

  const takeBooks = (side: Side, books: number) => {
    const next = take(latest.current.shelf, side, books, unitFor(latest.current.state.per_tap));
    latest.current.shelf = next.shelf;
    setShelf(next.shelf);
    if (next.emptied) {
      setFlowing(next.emptied);
      clearTimeout(flowTimer.current);
      flowTimer.current = later(() => setFlowing(undefined), EMPTY_SHELF_MS);
    }
    return next.book;
  };

  const float = (book: number, text: string, bg: string) => {
    const id = ++seq.current;
    setFloats((all) => [...all.slice(1 - MAX_FLOATS), { id, book, lane: id % 3, text, bg }]);
    later(() => setFloats((all) => all.filter((f) => f.id !== id)), FLOAT_MS);
  };

  /** 棚の book 番目の本の中心。root の左上からの位置。棚の枠・余白は StacksShelf.css と同じ数 */
  const bookCenter = (book: number): Point => {
    const root = rootRef.current?.getBoundingClientRect();
    const rect = shelfRef.current?.getBoundingClientRect();
    if (!root || !rect) return { x: 0, y: 0 };
    const rowHeight = (rect.height - 28 - 8 * (ROWS - 1)) / ROWS;
    return {
      x: rect.left - root.left + 28 + ((book % COLS) + 0.5) * ((rect.width - 56) / COLS),
      y: rect.top - root.top + 12 + Math.floor(book / COLS) * (rowHeight + 8) + rowHeight / 2,
    };
  };

  /** 掘り出し物を、最後にタップした本から台車へ飛ばす */
  const launch = (finds: Volume[]) => {
    const root = rootRef.current?.getBoundingClientRect();
    const cart = cartRef.current?.getBoundingClientRect();
    if (!root || !cart) return;
    const from = bookCenter(lastTapped.current);
    // 題名が画面の端で切れないように、止まる所を内側へ寄せる
    const top = { x: Math.max(84, Math.min(root.width - 84, from.x)), y: Math.max(112, from.y - 40) };
    const to = {
      x: cart.left - root.left + cart.width / 2,
      y: cart.bottom - root.top - 21 - 8 * Math.min(3, latest.current.shown),
    };
    for (const volume of finds) {
      const id = ++seq.current;
      setPrizes((all) => (all.length >= MAX_FLYING ? all : [...all, { id, volume, from, top, to }]));
      later(() => {
        setPrizes((all) => all.filter((p) => p.id !== id));
        setLanded((n) => n + 1);
        setHeard(`掘り出し物${prizeTitle(volume)}を拾った`);
      }, FLY_MS);
    }
  };

  const queueTap = useTapQueue(actions.tap, launch);

  const tapShelf = () => {
    const { state } = latest.current;
    if (state.found) return;
    navigator.vibrate?.(8);
    const books = wholeBooks(carry.current, "tap", state.per_tap);
    lastTapped.current = takeBooks("front", books);
    queueTap();
    float(lastTapped.current, `+${formatCount(books)}`, "var(--white)");
  };

  useAutoTake(state, (taker, books) => {
    const whole = wholeBooks(carry.current, taker.key, books);
    if (whole < 1) return;
    const book = takeBooks("back", whole);
    deliver(taker.key, bookCenter(book), bookColor(book, latest.current.shelf.no));
    float(book, `${taker.name} +${formatCount(whole)}`, taker.color);
  });

  return (
    <div className="library-stacks" ref={rootRef}>
      <div className="library-stacks__ceiling" aria-hidden="true" />
      <p className="library-stacks__info">
        <span>1タップ {formatRate(state.per_tap)} 冊</span>
        <span className="library-stacks__left">この棚 のこり {formatCount(remaining(shelf))} 冊</span>
      </p>
      <div className="library-stacks__stage">
        {/* 押した瞬間に調べる。キーボードの Enter / Space は click で受ける */}
        <button
          ref={shelfRef}
          className="library-stacks__tap"
          aria-label="棚の本を調べる"
          onPointerDown={tapShelf}
          onClick={(e) => e.detail === 0 && tapShelf()}
        >
          {flowing && <StacksShelf key={`out-${flowing.no}`} shelf={flowing} flow="out" />}
          <StacksShelf key={shelf.no} shelf={shelf} flow={flowing && "in"} />
        </button>
        <ShelfPeople crowd={crowd} hands={hands} hasLadder={hasLadder} />
        <div className="library-stacks__floats" aria-hidden="true">
          {floats.map((f) => (
            <span
              key={f.id}
              className="library-stacks__float"
              style={{ "--col": f.book % COLS, "--row": Math.floor(f.book / COLS), "--lane": f.lane } as CSSProperties}
            >
              <span style={{ background: f.bg }}>{f.text}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="library-stacks__floor">
        {countOf("light") > 0 && <Lamp />}
        <FloorPeople crowd={crowd} hands={hands} />
        <Trucks trucks={trucks} />
        <button
          className="library-stacks__cart"
          disabled={shown === 0}
          onClick={onOpenPicked}
          aria-label={shown ? `台車の拾った本 ${shown}冊。本棚に入れるか渡すかを選ぶ` : "台車。拾った本はまだない"}
        >
          {shown > 0 && <span className="library-stacks__cart-count">拾った本 {formatCount(shown)}</span>}
          <span
            key={landed}
            ref={cartRef}
            className={`library-stacks__cart-body${landed ? " library-stacks__cart-body--hop" : ""}`}
            style={{ marginTop: Math.max(0, 8 * Math.min(SHOWN_ON_CART, shown) - 10) }}
          >
            <Sprite bitmap={CART} palette={CART_PALETTE} scale={4} />
            {state.picked
              .slice(0, shown)
              .slice(-SHOWN_ON_CART)
              .map((book, i) => (
                <i
                  key={i}
                  className="library-stacks__cart-book"
                  style={{ left: 6 + (book.volume % 3) * 2, bottom: 16 + 8 * i, background: GENRE_COLORS[genreOf(book)] }}
                />
              ))}
          </span>
        </button>
      </div>
      <StacksFlights flights={flights} />
      <StacksPrizes prizes={prizes} />
      <div className="library-stacks__heard" role="status">
        {heard}
      </div>
    </div>
  );
}
