import { expect, test } from "bun:test";
import { bringBack, EMPTY_TRUCKS, load, unload } from "./trucks";

test("16冊で満杯になって運び出され、空で戻る", () => {
  let trucks = EMPTY_TRUCKS;
  for (let i = 0; i < 5; i++) trucks = load(trucks, 1, ["a", "b", "c"]);
  expect(trucks[1]).toEqual({ books: Array(5).fill(["a", "b", "c"]).flat(), away: false });

  trucks = load(trucks, 1, ["a", "b", "c"]); // 入りきらない分は捨てる
  expect(trucks[1].books.length).toBe(16);
  expect(trucks[1].away).toBe(true);
  expect(trucks[0]).toEqual({ books: [], away: false });

  trucks = unload(trucks, 1);
  expect(trucks[1]).toEqual({ books: [], away: true });
  expect(bringBack(trucks, 1)).toEqual(EMPTY_TRUCKS);
});
