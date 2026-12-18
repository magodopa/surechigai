import { useCallback, useEffect, useRef } from "react";
import type { Volume } from "./types";

const BATCH_MS = 150;

/**
 * 連打を約150msごとにまとめて core へ送る。前の送信が終わるまで、次は送らない。
 * 戻り値を押すたびに呼ぶ。離れるときは、残りも送る
 */
export function useTapQueue(send: (count: number) => Promise<Volume[]>, onFinds: (finds: Volume[]) => void) {
  const latest = useRef({ send, onFinds });
  latest.current = { send, onFinds };
  const queue = useRef({
    pending: 0,
    sending: false,
    leaving: false,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  });

  const flush = useCallback(async () => {
    const q = queue.current;
    q.timer = undefined;
    if (q.sending || q.pending === 0) return;
    q.sending = true;
    const count = q.pending;
    q.pending = 0;
    const finds = await latest.current.send(count);
    q.sending = false;
    if (!q.leaving) latest.current.onFinds(finds);
    if (q.pending === 0) return;
    if (q.leaving) void flush();
    else q.timer = setTimeout(flush, BATCH_MS);
  }, []);

  useEffect(() => {
    const q = queue.current;
    q.leaving = false;
    return () => {
      q.leaving = true;
      clearTimeout(q.timer);
      void flush();
    };
  }, [flush]);

  return useCallback(() => {
    const q = queue.current;
    q.pending++;
    q.timer ??= setTimeout(flush, BATCH_MS);
  }, [flush]);
}
