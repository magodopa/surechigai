// ブラウザで開いたときの見本。決まった状態を返すだけで、ゲームの計算はしない
import type {
  AwayReport,
  Genre,
  Helper,
  LibraryOpened,
  LibraryState,
  LibraryTapped,
  LibraryUpdate,
  MetNotice,
} from "./types";

const id = (n: number) => n.toString(16).padStart(2, "0").repeat(32);

const helper = (n: number, name: string, genre: Genre, stars: number, toNext: number | null, perSec: number, leavesIn: number | null): Helper => ({
  id: id(n),
  name,
  genre,
  stars,
  meets_to_next_star: toNext,
  per_sec: perSec,
  leaves_in_secs: leavesIn,
  matching_books: n % 3,
  other_books: n % 2,
});

const HELPERS = [
  helper(17, "はなこ", "literature", 2, 3, 12.4, 5 * 3600 + 720),
  helper(34, "たろう", "science", 1, 2, 8.3, 3 * 3600),
  helper(51, "とても長い名前のひとがここにいますよ", "art", 5, null, 24.9, 1500),
  helper(68, "", "law", 1, 1, 8.3, null),
  helper(85, "Alex", "art", 3, 2, 16.5, null),
];

const picked = (series: number, volume: number, onShelf: boolean, left: number) => ({
  series,
  volume,
  on_shelf: onShelf,
  left_after_shelving: left,
  gives: HELPERS.filter((h) => h.leaves_in_secs !== null).map((h) => ({ helper_id: h.id, per_sec: h.per_sec * 1.1 })),
});

const state: LibraryState = {
  library: 2,
  size: 3e6,
  checked: 620_030,
  found: false,
  found_books: 1,
  shiori: 26_011,
  per_sec: 58.2,
  trucks_per_sec: 12.6,
  sorters_per_sec: 0,
  per_tap: 21,
  tools: [
    { id: "cart", count: 4, price: 37, now: 21, next: 23 },
    { id: "truck", count: 8, price: 299, now: 12.6, next: 14.2 },
    { id: "ladder", count: 3, price: 586, now: 45.6, next: 48.4 },
    { id: "light", count: 2, price: 625, now: 152_000, next: 161_000 },
    { id: "sorter", count: 0, price: 30_000, now: 0, next: 6.6 },
  ],
  facilities: [
    { id: "reading_room", price: 20_000, built: true },
    { id: "board", price: 50_000, built: false },
    { id: "roster", price: 80_000, built: false },
    { id: "catalog", price: 100_000, built: false },
    { id: "lounge", price: 150_000, built: false },
    { id: "welcome_party", price: 200_000, built: false },
    { id: "connoisseur", price: 500_000, built: false },
  ],
  helpers: HELPERS,
  picked: [picked(0, 3, false, 1), picked(3, 1, true, 0), picked(7, 2, false, 3)],
  shelf: [
    ...[1, 2, 4].map((volume) => ({ series: 0, volume })),
    ...[1, 2, 3, 4, 5].map((volume) => ({ series: 3, volume })),
    { series: 7, volume: 1 },
  ],
};

const away: AwayReport = {
  secs: 7 * 3600 + 32 * 60,
  limit_secs: 12 * 3600,
  capped: false,
  books: 182_400,
  library: state.library,
  size: state.size,
  checked_before: 437_630,
  checked: state.checked,
  helpers: [
    { id: id(51), name: HELPERS[2].name, books: 96_000, left: false },
    { id: id(17), name: "はなこ", books: 52_300, left: false },
    { id: id(85), name: "Alex", books: 21_100, left: true },
  ],
  trucks: 13_000,
  sorters: 0,
  met: [
    { id: id(17), name: "はなこ", genre: "literature", first: false, stars_before: 1, stars: 2, meets_to_next_star: 3 },
    { id: id(34), name: "たろう", genre: "science", first: true, stars_before: 1, stars: 1, meets_to_next_star: 2 },
  ],
};

let met: MetNotice | null = {
  people: [{ id: id(34), name: "たろう", genre: "science", first: true, stars_before: 1, stars: 1, meets_to_next_star: 2 }],
  per_sec_before: 49.9,
  per_sec: state.per_sec,
};

export const libraryOpen = async (): Promise<LibraryOpened> => ({ state, away });
/** すれちがいの知らせは、最初の1回だけ返す */
export const libraryState = async (): Promise<LibraryUpdate> => {
  const update = { state, met };
  met = null;
  return update;
};
export const libraryAway = async (): Promise<AwayReport | null> => away;
/** 動きを確かめられるように、数だけ増やして、ときどき掘り出し物を返す */
export const libraryTap = async (count: number): Promise<LibraryTapped> => {
  state.checked += count * state.per_tap;
  state.shiori += count * state.per_tap;
  return { state: { ...state }, finds: Math.random() < 0.1 ? [{ series: 4, volume: 2 }] : [] };
};
export const libraryBuyTool = async (): Promise<LibraryState> => state;
export const libraryBuyFacility = async (): Promise<LibraryState> => state;
export const libraryShelve = async (): Promise<LibraryState> => state;
export const libraryGive = async (): Promise<LibraryState> => state;
export const libraryNext = async (): Promise<LibraryState> => state;
