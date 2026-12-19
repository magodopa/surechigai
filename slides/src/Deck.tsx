import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { NOTES } from "./notes";
import { useSlideSync } from "./sync";
import { LayoutGroup } from "motion/react";
import { Closing } from "./slides/Closing";
import { Demo } from "./slides/Demo";
import { Highlights } from "./slides/Highlights";
import { Hook } from "./slides/Hook";
import { Problem } from "./slides/Problem";
import { Solution } from "./slides/Solution";
import { Tech } from "./slides/Tech";

const GATED = import.meta.env.VITE_GATED === "1";

const SLIDES: ComponentType<{ revealed: boolean }>[] = [Hook, Problem, Solution, Demo, Tech, Highlights, Closing];

if (NOTES.length !== SLIDES.length) console.warn("notes.ts のページ数が、スライドの枚数と合っていません");

const SOLUTION = SLIDES.indexOf(Solution);
const DEMO = SLIDES.indexOf(Demo);
const SOLUTION_BEHIND_MS = 2500;

const STAGE_W = 1920;
const STAGE_H = 1080;

const slideFromHash = () => {
  const n = Number(location.hash.slice(1));
  return Number.isInteger(n) && n >= 0 && n < SLIDES.length ? n : 0;
};

export function Deck() {
  const [pinged, setPinged] = useState(0);
  const { index, go, revealed } = useSlideSync(SLIDES.length, slideFromHash(), "slides", () => setPinged(Date.now()));
  const [scale, setScale] = useState(1);
  const [prevIndex, setPrevIndex] = useState(index);
  const [solutionBehind, setSolutionBehind] = useState(false);
  const [demoOverSolution, setDemoOverSolution] = useState(false);
  if (index !== prevIndex) {
    const fromSolution = prevIndex === SOLUTION && index === DEMO;
    setPrevIndex(index);
    setSolutionBehind(fromSolution);
    setDemoOverSolution(fromSolution);
  }

  useEffect(() => {
    if (!solutionBehind) return;
    const id = setTimeout(() => setSolutionBehind(false), SOLUTION_BEHIND_MS);
    return () => clearTimeout(id);
  }, [solutionBehind]);

  useEffect(() => {
    const fit = () => setScale(Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") go(index + 1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(index - 1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [index, go]);

  useEffect(() => {
    history.replaceState(null, "", `#${index}`);
  }, [index]);

  const Slide = SLIDES[index];
  const slideRevealed = !GATED || revealed;
  const layers: ReactNode[] = [];
  if (index === SOLUTION || (index === DEMO && solutionBehind)) {
    layers.push(
      <div key="solution" className="layer">
        <Solution />
      </div>,
    );
  }
  if (index !== SOLUTION) {
    layers.push(
      <div key={`slide-${index}`} className={index === DEMO && demoOverSolution ? "layer layer--over-solution" : "layer"}>
        <Slide revealed={slideRevealed} />
      </div>,
    );
  }
  return (
    <div className="viewport">
      <div className="stage" style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}>
        <LayoutGroup>
          {layers}
        </LayoutGroup>
        {pinged > 0 && <span key={pinged} className="ping" aria-hidden onAnimationEnd={() => setPinged(0)} />}
        <ol className="progress" aria-hidden>
          {SLIDES.map((_, i) => (
            <li key={i} className={i === index ? "is-current" : ""} />
          ))}
        </ol>
      </div>
    </div>
  );
}
