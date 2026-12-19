import { expect, test } from "bun:test";
import { applyTimerCommand, elapsedSec, formatClock, initialTimer, pauseTimer, startTimer, swipeDirection } from "./presenter-logic";

test("動いている間だけ時間がたつ", () => {
  const running = startTimer(initialTimer, 1_000);
  expect(elapsedSec(running, 4_000)).toBe(3);

  const paused = pauseTimer(running, 4_000);
  expect(elapsedSec(paused, 10_000)).toBe(3);

  const resumed = startTimer(paused, 10_000);
  expect(elapsedSec(resumed, 12_000)).toBe(5);
});

test("開始前は0秒で、二重に開始しても起点は変わらない", () => {
  expect(elapsedSec(initialTimer, 5_000)).toBe(0);
  const running = startTimer(initialTimer, 1_000);
  expect(startTimer(running, 3_000)).toEqual(running);
});

test("残り時間を m:ss で出し、超えたら + を付ける", () => {
  expect(formatClock(300)).toBe("5:00");
  expect(formatClock(245)).toBe("4:05");
  expect(formatClock(0)).toBe("0:00");
  expect(formatClock(-12)).toBe("+0:12");
  expect(formatClock(-75)).toBe("+1:15");
});

test("左へのスワイプで次、右へのスワイプで前に進む", () => {
  expect(swipeDirection(-120, 10)).toBe(1);
  expect(swipeDirection(120, -10)).toBe(-1);
});

test("短い動きや縦の動きでは、ページを動かさない", () => {
  expect(swipeDirection(-30, 0)).toBe(0);
  expect(swipeDirection(-100, 90)).toBe(0);
  expect(swipeDirection(0, 200)).toBe(0);
});

test("操作の名前でタイマーを動かせる", () => {
  const running = applyTimerCommand(initialTimer, "start", 1_000);
  expect(running.startedAt).toBe(1_000);
  const paused = applyTimerCommand(running, "pause", 4_000);
  expect(elapsedSec(paused, 9_000)).toBe(3);
  expect(applyTimerCommand(paused, "reset", 9_000)).toEqual(initialTimer);
  expect(applyTimerCommand(running, "reset", 4_000)).toEqual(initialTimer);
});
