// 床のブックトラックにたまった本。見た目だけのもので、保存しない

/** 床に並べるブックトラックの上限 */
export const MAX_TRUCKS = 3;
/** 2段 × 8冊で満杯 */
const CAPACITY = 16;

/** books は入れた順の本の色。away は、満杯で運び出している間 */
export type Truck = { books: string[]; away: boolean };

export const EMPTY_TRUCKS: Truck[] = Array.from({ length: MAX_TRUCKS }, () => ({ books: [], away: false }));

const replace = (trucks: Truck[], index: number, truck: Truck) => trucks.map((t, i) => (i === index ? truck : t));

/** 本を入れる。満杯になったら away にする */
export function load(trucks: Truck[], index: number, added: string[]): Truck[] {
  const books = [...trucks[index].books, ...added].slice(0, CAPACITY);
  return replace(trucks, index, { books, away: books.length === CAPACITY });
}

export const unload = (trucks: Truck[], index: number) => replace(trucks, index, { books: [], away: true });
export const bringBack = (trucks: Truck[], index: number) => replace(trucks, index, { books: [], away: false });
