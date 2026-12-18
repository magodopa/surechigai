import "./StatusBar.css";
import { useEffect, useRef, useState } from "react";
import { Shiori } from "./Shiori";
import { formatCount, formatProgress, formatRate } from "./text";
import type { LibraryState } from "./types";

interface Props {
  state: LibraryState;
}

const PAID_MS = 1_000;

/** しおり・見つけた本・調べた冊数。どのタブでも画面の上に出す */
export function StatusBar({ state }: Props) {
  const { shiori, checked, size } = state;
  // 買い物で減った数。安い物だと、しおりの桁の表示では減ったことが見えないため浮かべる
  const [paid, setPaid] = useState<{ amount: number; seq: number }>();
  const before = useRef(shiori);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const spent = before.current - shiori;
    before.current = shiori;
    if (spent <= 0) return;
    setPaid((last) => ({ amount: spent, seq: (last?.seq ?? 0) + 1 }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPaid(undefined), PAID_MS);
  }, [shiori]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <section className="library-status">
      <div className="library-status__row">
        <span className="library-status__shiori">
          <Shiori amount={shiori} />
          {paid && (
            <span key={paid.seq} className="library-status__paid" aria-hidden="true">
              -{formatCount(paid.amount)}
            </span>
          )}
        </span>
        <span>見つけた本 {formatCount(state.found_books)}冊</span>
        <span>毎秒 {formatRate(state.per_sec)} 冊</span>
      </div>
      <div
        className="library-status__bar"
        role="progressbar"
        aria-label="調べた冊数"
        aria-valuemin={0}
        aria-valuemax={size}
        aria-valuenow={checked}
      >
        <div className="library-status__fill" style={{ width: `${Math.min(100, (checked / size) * 100)}%` }} />
      </div>
      <div className="library-status__place">
        第{state.library}書庫 ・ 調べた本 {formatProgress(checked)} / {formatProgress(size)} 冊
      </div>
    </section>
  );
}
