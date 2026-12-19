import { useEffect, useRef, useState } from "react";
import { NOTES, TOTAL_SEC } from "./notes";
import { elapsedSec, formatClock, swipeDirection } from "./presenter-logic";
import { useSlideSync } from "./sync";
import "./presenter.css";

const TICK_MS = 200;
const WARN_REMAINING_SEC = 60;
const LINK_OK_MS = 8000;

export function Presenter() {
  const { index, go, connected, ping, timer, clockOffset, timerCommand, revealed, setRevealed } = useSlideSync(NOTES.length, 0, "presenter");
  const [link, setLink] = useState<{ state: "idle" | "checking" | "ok" | "fail"; ms?: number }>({ state: "idle" });
  const [now, setNow] = useState(Date.now);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const running = timer.startedAt !== null;
  const elapsed = elapsedSec(timer, now + clockOffset);
  const remaining = Math.ceil(TOTAL_SEC - elapsed);
  const pageLeft = Math.ceil(NOTES[index].until - elapsed);
  const next = NOTES[index + 1];

  useEffect(() => {
    setLink({ state: "idle" });
  }, [connected]);

  useEffect(() => {
    if (link.state !== "ok") return;
    const id = setTimeout(() => setLink({ state: "idle" }), LINK_OK_MS);
    return () => clearTimeout(id);
  }, [link]);

  const checkLink = async () => {
    setLink({ state: "checking" });
    const ms = await ping();
    setLink(ms === null ? { state: "fail" } : { state: "ok", ms: Math.round(ms) });
  };

  const linkView = connected
    ? {
        idle: { label: "サーバーにつながっています。タップでスライドを確認", tone: "idle" },
        checking: { label: "確認中…", tone: "idle" },
        ok: { label: `スライドに届きました(${link.ms}ミリ秒)`, tone: "ok" },
        fail: { label: "スライドから返事がありません", tone: "bad" },
      }[link.state]
    : { label: "切断中。Mac のスクリーンは動きません", tone: "bad" };

  const toggle = () => {
    timerCommand(running ? "pause" : "start");
    if (!running) navigator.wakeLock?.request("screen").catch(() => {});
  };

  return (
    <div
      className="presenter"
      onTouchStart={(e) => (touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const start = touchStart.current;
        if (!start) return;
        const { clientX, clientY } = e.changedTouches[0];
        go(index + swipeDirection(clientX - start.x, clientY - start.y));
      }}
    >
      <header className="p-timer">
        <div className="p-clock-row">
          <span className={`p-clock ${remaining < 0 ? "is-over" : remaining <= WARN_REMAINING_SEC ? "is-warn" : ""}`}>
            {formatClock(remaining)}
          </span>
          <button className="p-button" onClick={toggle} disabled={!connected}>
            {running ? "とめる" : "はじめる"}
          </button>
          <button className="p-button p-button--sub" onClick={() => timerCommand("reset")} disabled={!connected}>
            リセット
          </button>
        </div>
        <button className={`p-link is-${linkView.tone}`} onClick={checkLink} disabled={!connected || link.state === "checking"}>
          {linkView.label}
        </button>
        <p className={`p-pace ${pageLeft < 0 ? "is-over" : ""}`}>
          このページ {pageLeft < 0 ? `超過 ${formatClock(-pageLeft)}` : `あと ${formatClock(pageLeft)}`}
        </p>
      </header>

      <main className="p-body">
        <p className="p-page">
          {index + 1} / {NOTES.length}　{NOTES[index].title}
        </p>
        {index === 0 && (
          <button className={`p-reveal ${revealed ? "is-on" : ""}`} onClick={() => setRevealed(!revealed)} disabled={!connected}>
            {revealed ? "問いを隠す(いま表示中)" : "問いを表示する"}
          </button>
        )}
        <p className="p-script">{NOTES[index].script}</p>
      </main>

      <footer className="p-nav">
        <button className="p-button p-button--sub" onClick={() => go(index - 1)} disabled={index === 0}>
          ← 前へ
        </button>
        <span className="p-next">{next ? <><small>次のページ</small>{next.title}</> : "最後のページ"}</span>
        <button className="p-button" onClick={() => go(index + 1)} disabled={!next}>
          次へ →
        </button>
      </footer>
    </div>
  );
}
