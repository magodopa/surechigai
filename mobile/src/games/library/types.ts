// core(core/src/library/view.rs)が返す形。画面は計算せず、ここにある数をそのまま出す

export type Genre = "literature" | "science" | "art" | "law";
export type ToolId = "cart" | "truck" | "ladder" | "light" | "sorter";
export type FacilityId =
  | "reading_room"
  | "board"
  | "roster"
  | "catalog"
  | "lounge"
  | "welcome_party"
  | "connoisseur";

/** 掘り出し物の1冊。series は 0〜11、volume は 1〜5。ジャンルは series を3で割った商(文学・理工・芸術・法学の順) */
export type Volume = { series: number; volume: number };

/**
 * now と next は、いまと、もう1つ買ったあとの効き目。道具ごとに意味が違う。
 * cart: 1タップの冊数 / truck・sorter: その道具の毎秒の冊数 /
 * ladder: 来ている手伝い全員の毎秒の冊数(誰も来ていなければ倍率) / light: 留守の1時間の冊数
 */
export type Tool = { id: ToolId; count: number; price: number; now: number; next: number };

export type Facility = { id: FacilityId; price: number; built: boolean };

export type Helper = {
  /** 公開鍵の16進。HistoryItem の id と同じ */
  id: string;
  name: string;
  genre: Genre;
  stars: number;
  /** 次の★まであと何回会うか。★5 なら null */
  meets_to_next_star: number | null;
  /** 毎秒の冊数。帰った人は、来ているとしたときの速さ */
  per_sec: number;
  /** 帰るまでの秒数。帰った人は null */
  leaves_in_secs: number | null;
  /** 渡した本の数。matching は専門と同じジャンル、other はそれ以外 */
  matching_books: number;
  other_books: number;
};

/** 拾って、まだ使い道を決めていない本 */
export type PickedBook = Volume & {
  /** もう本棚にある巻なので、渡すことしかできない */
  on_shelf: boolean;
  /** 本棚に入れたあと、シリーズがそろうまであと何巻か。on_shelf なら今の残り */
  left_after_shelving: number;
  /** いま来ている人に渡したあとの、その人の毎秒の冊数。先頭の本だけに入り、ほかの本は空 */
  gives: { helper_id: string; per_sec: number }[];
};

export type LibraryState = {
  /** 何こめの書庫か。1 から */
  library: number;
  size: number;
  checked: number;
  /** 目的の本を見つけて、次の書庫に移るのを待っている */
  found: boolean;
  /** 本棚に飾った、目的の本の数 */
  found_books: number;
  shiori: number;
  /** 全体の毎秒の冊数 */
  per_sec: number;
  trucks_per_sec: number;
  sorters_per_sec: number;
  per_tap: number;
  /** 画面に並べてよいものだけ */
  tools: Tool[];
  facilities: Facility[];
  /** 会った人全員。いま来ている人が先で、その中は最後に会ったのが新しい順 */
  helpers: Helper[];
  /** 拾った順 */
  picked: PickedBook[];
  shelf: Volume[];
};

/** 新しくすれちがった人か、帰ったあとにまた会った人 */
export type MetPerson = {
  id: string;
  name: string;
  genre: Genre;
  /** 初めて会った */
  first: boolean;
  stars_before: number;
  stars: number;
  meets_to_next_star: number | null;
};

/** ゲーム中にすれちがったことの知らせ */
export type MetNotice = { people: MetPerson[]; per_sec_before: number; per_sec: number };

/** 留守の間の進み */
export type AwayReport = {
  secs: number;
  limit_secs: number;
  /** 上限まで進んで止まった */
  capped: boolean;
  /** 調べた冊数の合計。増えたしおりと同じ */
  books: number;
  library: number;
  size: number;
  checked_before: number;
  checked: number;
  /** 冊数が多い順。left は、もう帰った人 */
  helpers: { id: string; name: string; books: number; left: boolean }[];
  trucks: number;
  sorters: number;
  met: MetPerson[];
};

/** ゲームを開いたとき。留守が1分未満か、1冊も進んでいなければ away は null */
export type LibraryOpened = { state: LibraryState; away: AwayReport | null };
/** 1秒ごとの読み直し。知らせは1人につき1回だけ届く */
export type LibraryUpdate = { state: LibraryState; met: MetNotice | null };
/** finds は、このタップで出た掘り出し物 */
export type LibraryTapped = { state: LibraryState; finds: Volume[] };
