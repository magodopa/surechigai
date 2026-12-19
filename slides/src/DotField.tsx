import "./dotfield.css";

const COLS = 36;
const ROWS = 20;
const RIPPLE_DELAY = -0.12;

const delays = Array.from({ length: COLS * ROWS }, (_, i) => {
  const dx = (i % COLS) - (COLS - 1) / 2;
  const dy = Math.floor(i / COLS) - (ROWS - 1) / 2;
  return Math.hypot(dx, dy) * RIPPLE_DELAY;
});

export function DotField() {
  return (
    <div className="dots" style={{ gridTemplateColumns: `repeat(${COLS}, 24px)` }} aria-hidden>
      {delays.map((delay, i) => (
        <span key={i} className="dot" style={{ ["--delay" as string]: `${delay}s` }} />
      ))}
    </div>
  );
}
