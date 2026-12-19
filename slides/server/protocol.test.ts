import { expect, test } from "bun:test";
import {
  indexMessage,
  parseIndex,
  parseMessage,
  pingMessage,
  pongMessage,
  revealMessage,
  timerCommandMessage,
  timerStateMessage,
} from "./protocol";

test("ページ番号のメッセージを読める", () => {
  expect(parseIndex('{"index":3}')).toBe(3);
  expect(parseIndex('{"index":0}')).toBe(0);
});

test("壊れた JSON は捨てる", () => {
  expect(parseIndex("not json")).toBeNull();
  expect(parseIndex("")).toBeNull();
});

test("整数でないもの、範囲外のものは捨てる", () => {
  expect(parseIndex('{"index":-1}')).toBeNull();
  expect(parseIndex('{"index":1.5}')).toBeNull();
  expect(parseIndex('{"index":"2"}')).toBeNull();
  expect(parseIndex('{"index":100}')).toBeNull();
  expect(parseIndex("{}")).toBeNull();
  expect(parseIndex("null")).toBeNull();
});

test("確認用の ping と pong を読める", () => {
  expect(parseMessage('{"ping":1700000000000}')).toEqual({ kind: "ping", id: 1700000000000 });
  expect(parseMessage('{"pong":42}')).toEqual({ kind: "pong", id: 42 });
});

test("ページ番号のメッセージも、同じ関数で読める", () => {
  expect(parseMessage('{"index":3}')).toEqual({ kind: "index", index: 3 });
});

test("ping と pong の id が不正なら捨てる", () => {
  expect(parseMessage('{"ping":-1}')).toBeNull();
  expect(parseMessage('{"ping":1.5}')).toBeNull();
  expect(parseMessage('{"ping":"1"}')).toBeNull();
  expect(parseMessage('{"pong":null}')).toBeNull();
  expect(parseMessage('{"hello":1}')).toBeNull();
});

test("送るメッセージは、読み返すと元の値に戻る", () => {
  expect(parseMessage(pingMessage(7))).toEqual({ kind: "ping", id: 7 });
  expect(parseMessage(pongMessage(7))).toEqual({ kind: "pong", id: 7 });
  expect(parseMessage(indexMessage(2))).toEqual({ kind: "index", index: 2 });
});

test("タイマーの操作を読める", () => {
  expect(parseMessage('{"timerCommand":"start"}')).toEqual({ kind: "timerCommand", command: "start" });
  expect(parseMessage('{"timerCommand":"pause"}')).toEqual({ kind: "timerCommand", command: "pause" });
  expect(parseMessage('{"timerCommand":"reset"}')).toEqual({ kind: "timerCommand", command: "reset" });
});

test("知らないタイマー操作は捨てる", () => {
  expect(parseMessage('{"timerCommand":"stop"}')).toBeNull();
  expect(parseMessage('{"timerCommand":1}')).toBeNull();
});

test("タイマーの状態を読める", () => {
  const timer = { startedAt: 1_700_000_000_000, elapsedBeforeMs: 2500 };
  expect(parseMessage(timerStateMessage(timer, 1_700_000_001_000))).toEqual({ kind: "timerState", timer, now: 1_700_000_001_000 });
  const idle = { startedAt: null, elapsedBeforeMs: 0 };
  expect(parseMessage(timerStateMessage(idle, 5))).toEqual({ kind: "timerState", timer: idle, now: 5 });
});

test("タイマーの状態が不正なら捨てる", () => {
  expect(parseMessage('{"timer":{"startedAt":"1","elapsedBeforeMs":0},"now":1}')).toBeNull();
  expect(parseMessage('{"timer":{"startedAt":null,"elapsedBeforeMs":-1},"now":1}')).toBeNull();
  expect(parseMessage('{"timer":{"startedAt":null,"elapsedBeforeMs":0}}')).toBeNull();
  expect(parseMessage('{"timer":null,"now":1}')).toBeNull();
});

test("タイマー操作のメッセージは、読み返すと元に戻る", () => {
  expect(parseMessage(timerCommandMessage("reset"))).toEqual({ kind: "timerCommand", command: "reset" });
});

test("問いの表示と非表示を読める", () => {
  expect(parseMessage('{"reveal":true}')).toEqual({ kind: "reveal", revealed: true });
  expect(parseMessage('{"reveal":false}')).toEqual({ kind: "reveal", revealed: false });
});

test("問いの表示が真偽値でなければ捨てる", () => {
  expect(parseMessage('{"reveal":"yes"}')).toBeNull();
  expect(parseMessage('{"reveal":1}')).toBeNull();
  expect(parseMessage('{"reveal":null}')).toBeNull();
});

test("問いの表示のメッセージは、読み返すと元に戻る", () => {
  expect(parseMessage(revealMessage(true))).toEqual({ kind: "reveal", revealed: true });
  expect(parseMessage(revealMessage(false))).toEqual({ kind: "reveal", revealed: false });
});
