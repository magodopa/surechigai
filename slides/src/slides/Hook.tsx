import { motion } from "motion/react";
import { DotField } from "../DotField";
import { steps } from "../motion";
import "./hook.css";

export function Hook({ revealed }: { revealed: boolean }) {
  return (
    <div className="hook">
      <DotField />
      {revealed && (
        <motion.h1
          className="hook-text"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: steps }}
        >
          ゼミの<em>2時間</em>のためだけに
          <br />
          大学行くの、モチベなくなりませんか？
        </motion.h1>
      )}
    </div>
  );
}
