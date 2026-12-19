import { useEffect, useState } from "react";
import { LayoutGroup } from "motion/react";
import { Closing } from "./slides/Closing";
import { Demo } from "./slides/Demo";
import { Hook } from "./slides/Hook";
import { Problem } from "./slides/Problem";
import { Process } from "./slides/Process";
import { Solution } from "./slides/Solution";
import { Tech } from "./slides/Tech";

const SLIDES = [Hook, Problem, Solution, Demo, Process, Tech, Closing];

const STAGE_W = 1920;
const STAGE_H = 1080;

const slideFromHash = () => {
  const n = Number(location.hash.slice(1));
  return Number.isInteger(n) && n >= 0 && n < SLIDES.length ? n : 0;
};

export function Deck() {
  const [index, setIndex] = useState(slideFromHash);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const fit = () => setScale(Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const move = (delta: number) => setIndex((i) => Math.min(SLIDES.length - 1, Math.max(0, i + delta)));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") move(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") move(-1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    history.replaceState(null, "", `#${index}`);
  }, [index]);

  const Slide = SLIDES[index];
  return (
    <div className="viewport">
      <div className="stage" style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}>
        <LayoutGroup>
          <Slide />
        </LayoutGroup>
        <ol className="progress" aria-hidden>
          {SLIDES.map((_, i) => (
            <li key={i} className={i === index ? "is-current" : ""} />
          ))}
        </ol>
      </div>
    </div>
  );
}
