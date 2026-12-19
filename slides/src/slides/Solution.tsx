import { motion } from "motion/react";
import { steps } from "../motion";
import { Person } from "../Person";
import { PEOPLE } from "../people";
import "./slides.css";

export function Solution() {
  return (
    <div className="page page--plaza">
      <div className="ground" aria-hidden />
      <motion.h2 className="title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.3, ease: steps }}>
        すれ違うだけで、仲間の<em>気配</em>が集まる。
      </motion.h2>
      <motion.p className="lead" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.7, ease: steps }}>
        近くの人とカードを交換して、広場に人が集まるアプリ「すれ違い」。
      </motion.p>
      {PEOPLE.map(({ id, near: [x, y] }) => (
        <Person key={id} id={id} x={x} y={y} near />
      ))}
    </div>
  );
}
