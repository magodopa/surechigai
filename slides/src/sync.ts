import { useCallback, useEffect, useRef, useState } from "react";
import { indexMessage, parseMessage, pingMessage, pongMessage, revealMessage, timerCommandMessage } from "../server/protocol";
import { initialTimer, type TimerCommand, type TimerState } from "./presenter-logic";

const RECONNECT_MS = 2000;
const PING_TIMEOUT_MS = 3000;
const TIMER_KEY = "slides.timer.v2";

interface SharedTimer {
  timer: TimerState;
  /** サーバーの時刻から、この端末の時計がどれだけずれているか(ミリ秒) */
  offset: number;
}

function loadTimer(): SharedTimer {
  try {
    return JSON.parse(localStorage.getItem(TIMER_KEY) ?? "") ?? { timer: initialTimer, offset: 0 };
  } catch {
    return { timer: initialTimer, offset: 0 };
  }
}

export type Role = "slides" | "presenter";

/**
 * スライドとスマホで同じページ番号を共有する。つながらないときは、その端末の中だけで動く。
 * 切れている間にスマホ(presenter)でページを動かしたときだけ、再接続でそのページ番号を優先する。
 * 動かしていなければ、ほかの人が進めたページにそのまま従う。
 * タイマーはサーバーが持ち、全員で共有する
 */
export function useSlideSync(count: number, initial: number, role: Role, onPing?: () => void) {
  const [index, setIndex] = useState(initial);
  const [connected, setConnected] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const indexRef = useRef(initial);
  const onPingRef = useRef(onPing);
  const pending = useRef(new Map<number, () => void>());
  const movedOffline = useRef(false);
  const [revealed, setRevealedState] = useState(false);
  const [shared, setShared] = useState(loadTimer);

  useEffect(() => {
    onPingRef.current = onPing;
  });

  const apply = useCallback((next: number) => {
    indexRef.current = next;
    setIndex(next);
  }, []);

  useEffect(() => {
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;
    let skipServerState = false;

    const connect = () => {
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
      socket.current = ws;
      ws.onopen = () => {
        setConnected(true);
        if (role === "presenter" && movedOffline.current) {
          ws.send(indexMessage(indexRef.current));
          skipServerState = true;
          movedOffline.current = false;
        }
      };
      ws.onmessage = ({ data }) => {
        const message = parseMessage(String(data));
        if (!message) return;
        if (message.kind === "index") {
          if (skipServerState) skipServerState = false;
          else if (message.index < count) apply(message.index);
        } else if (message.kind === "timerState") {
          const next = { timer: message.timer, offset: message.now - Date.now() };
          localStorage.setItem(TIMER_KEY, JSON.stringify(next));
          setShared(next);
        } else if (message.kind === "reveal") {
          setRevealedState(message.revealed);
        } else if (message.kind === "ping" && role === "slides") {
          ws.send(pongMessage(message.id));
          onPingRef.current?.();
        } else if (message.kind === "pong") {
          pending.current.get(message.id)?.();
        }
      };
      ws.onclose = () => {
        setConnected(false);
        if (!closed) retry = setTimeout(connect, RECONNECT_MS);
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      socket.current?.close();
    };
  }, [count, role, apply]);

  const go = useCallback(
    (next: number) => {
      const clamped = Math.min(count - 1, Math.max(0, next));
      apply(clamped);
      if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(indexMessage(clamped));
      else movedOffline.current = true;
    },
    [count, apply],
  );

  const timerCommand = useCallback((command: TimerCommand) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(timerCommandMessage(command));
  }, []);

  const setRevealed = useCallback((next: boolean) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(revealMessage(next));
  }, []);

  /** スライドの画面まで届いて、返事が来るまでの往復時間(ミリ秒)。届かなければ null */
  const ping = useCallback(
    () =>
      new Promise<number | null>((resolve) => {
        const ws = socket.current;
        if (ws?.readyState !== WebSocket.OPEN) return resolve(null);
        const id = Date.now();
        const startedAt = performance.now();
        const timer = setTimeout(() => {
          pending.current.delete(id);
          resolve(null);
        }, PING_TIMEOUT_MS);
        pending.current.set(id, () => {
          clearTimeout(timer);
          pending.current.delete(id);
          resolve(performance.now() - startedAt);
        });
        ws.send(pingMessage(id));
      }),
    [],
  );

  return { index, go, connected, ping, timer: shared.timer, clockOffset: shared.offset, timerCommand, revealed, setRevealed };
}
