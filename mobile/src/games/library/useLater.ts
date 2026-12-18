import { useCallback, useEffect, useRef } from "react";

type Timer = ReturnType<typeof setTimeout>;

/** setTimeout と同じ。画面を離れたら、まだ動いていないものを全部止める */
export function useLater() {
  const waiting = useRef(new Set<Timer>());

  useEffect(() => {
    const timers = waiting.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return useCallback((run: () => void, ms: number): Timer => {
    const timer = setTimeout(() => {
      waiting.current.delete(timer);
      run();
    }, ms);
    waiting.current.add(timer);
    return timer;
  }, []);
}
