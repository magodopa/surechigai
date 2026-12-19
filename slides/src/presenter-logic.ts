export interface TimerState {
  startedAt: number | null;
  elapsedBeforeMs: number;
}

export const initialTimer: TimerState = { startedAt: null, elapsedBeforeMs: 0 };

export const startTimer = (timer: TimerState, now: number): TimerState =>
  timer.startedAt === null ? { startedAt: now, elapsedBeforeMs: timer.elapsedBeforeMs } : timer;

export const pauseTimer = (timer: TimerState, now: number): TimerState =>
  timer.startedAt === null ? timer : { startedAt: null, elapsedBeforeMs: timer.elapsedBeforeMs + now - timer.startedAt };

export type TimerCommand = "start" | "pause" | "reset";

export function applyTimerCommand(timer: TimerState, command: TimerCommand, now: number): TimerState {
  if (command === "start") return startTimer(timer, now);
  if (command === "pause") return pauseTimer(timer, now);
  return initialTimer;
}

export const elapsedSec = (timer: TimerState, now: number): number =>
  (timer.elapsedBeforeMs + (timer.startedAt === null ? 0 : now - timer.startedAt)) / 1000;

/** 整数の秒を m:ss にする。マイナスは時間を超えた分で、+ を付ける */
export function formatClock(sec: number): string {
  const abs = Math.abs(sec);
  return `${sec < 0 ? "+" : ""}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
}

const SWIPE_MIN_PX = 60;
const SWIPE_HORIZONTAL_RATIO = 1.5;

/** 左へのスワイプで 1(次へ)、右へのスワイプで -1(前へ)。縦スクロールや短い動きでは 0 */
export function swipeDirection(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_HORIZONTAL_RATIO) return 0;
  return dx < 0 ? 1 : -1;
}
