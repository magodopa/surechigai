import { expect, test } from "bun:test";
import { placePeople, reseat } from "./crowd";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const summary = (n: number, hasLadder: boolean) => {
  const { scale, people, more } = placePeople(ids(n), hasLadder);
  return [scale, people.length, more];
};

test("脚立があると8人まで2倍、61人まで1倍、それより多い人は「ほか」になる", () => {
  expect(summary(0, true)).toEqual([2, 0, 0]);
  expect(summary(8, true)).toEqual([2, 8, 0]);
  expect(summary(9, true)).toEqual([1, 9, 0]);
  expect(summary(61, true)).toEqual([1, 61, 0]);
  expect(summary(64, true)).toEqual([1, 61, 3]);
});

test("脚立がないと7人まで2倍、56人まで1倍で、はしごには誰もいない", () => {
  expect(summary(7, false)).toEqual([2, 7, 0]);
  expect(summary(8, false)).toEqual([1, 8, 0]);
  expect(summary(57, false)).toEqual([1, 56, 1]);
  expect(placePeople(ids(56), false).people.some((p) => p.place === "ladder")).toBe(false);
});

test("吹き出しは2人まで", () => {
  for (const n of [1, 5, 8, 61]) {
    expect(placePeople(ids(n), true).people.filter((p) => p.bubble).length).toBeLessThanOrEqual(2);
  }
});

test("会った順が入れ替わっても、席は変わらず同じ配列のまま", () => {
  const seats = reseat([], ["c", "b", "a"]);
  expect(seats).toEqual(["a", "b", "c"]);
  expect(reseat(seats, ["a", "c", "b"])).toBe(seats);
});

test("帰った人の席には、後ろの人か新しく来た人が入る", () => {
  expect(reseat(["a", "b", "c", "d"], ["d", "c", "a"])).toEqual(["a", "d", "c"]);
  expect(reseat(["a", "b", "c"], ["x", "c", "a"])).toEqual(["a", "x", "c"]);
  expect(reseat(["a", "b", "c", "d"], ["b"])).toEqual(["b"]);
  expect(reseat(["a"], [])).toEqual([]);
});
