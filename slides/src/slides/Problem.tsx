import { motion } from "motion/react";
import { steps } from "../motion";
import { Person } from "../Person";
import { PEOPLE } from "../people";
import "./slides.css";

export function Problem() {
  return (
    <div className="page">
      <motion.h2 className="title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, ease: steps }}>
        大学に行く理由が、<em>授業だけ</em>。
      </motion.h2>
      <motion.p className="lead" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.4, ease: steps }}>
        同じ学科の仲間は、同じ校舎にいるのに、気配が見えない。
      </motion.p>
      {PEOPLE.map(({ id, far: [x, y] }) => (
        <Person key={id} id={id} x={x} y={y} near={false} />
      ))}
    </div>
  );
}
