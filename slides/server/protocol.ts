import type { TimerCommand, TimerState } from "../src/presenter-logic";

export const MAX_INDEX = 99;
const TIMER_COMMANDS: readonly unknown[] = ["start", "pause", "reset"];

export type Message =
  | { kind: "index"; index: number }
  | { kind: "ping"; id: number }
  | { kind: "pong"; id: number }
  | { kind: "timerCommand"; command: TimerCommand }
  | { kind: "timerState"; timer: TimerState; now: number }
  | { kind: "reveal"; revealed: boolean };

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function parseTimer(value: unknown): TimerState | null {
  const { startedAt, elapsedBeforeMs } = (value ?? {}) as Record<string, unknown>;
  if (startedAt !== null && !isFiniteNumber(startedAt)) return null;
  if (!isFiniteNumber(elapsedBeforeMs) || elapsedBeforeMs < 0) return null;
  return { startedAt, elapsedBeforeMs };
}

const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** スライドとスマホの間で流れるメッセージを読む。外から来る値なので、形も範囲も確かめる */
export function parseMessage(raw: string): Message | null {
  try {
    const message = JSON.parse(raw) ?? {};
    if (Number.isInteger(message.index) && message.index >= 0 && message.index <= MAX_INDEX) {
      return { kind: "index", index: message.index };
    }
    if (isId(message.ping)) return { kind: "ping", id: message.ping };
    if (isId(message.pong)) return { kind: "pong", id: message.pong };
    if (typeof message.reveal === "boolean") return { kind: "reveal", revealed: message.reveal };
    if (TIMER_COMMANDS.includes(message.timerCommand)) return { kind: "timerCommand", command: message.timerCommand };
    const timer = parseTimer(message.timer);
    if (timer && isFiniteNumber(message.now)) return { kind: "timerState", timer, now: message.now };
    return null;
  } catch {
    return null;
  }
}

export function parseIndex(raw: string): number | null {
  const message = parseMessage(raw);
  return message?.kind === "index" ? message.index : null;
}

export const indexMessage = (index: number) => JSON.stringify({ index });
export const pingMessage = (id: number) => JSON.stringify({ ping: id });
export const pongMessage = (id: number) => JSON.stringify({ pong: id });
export const timerCommandMessage = (command: TimerCommand) => JSON.stringify({ timerCommand: command });
export const timerStateMessage = (timer: TimerState, now: number) => JSON.stringify({ timer, now });
export const revealMessage = (revealed: boolean) => JSON.stringify({ reveal: revealed });
