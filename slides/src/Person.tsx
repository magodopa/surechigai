import { Avatar } from "@app/pixel/Avatar";
import { motion } from "motion/react";
import { steps } from "./motion";

export const PERSON_SIZE = 200;

interface Props {
  id: string;
  x: number;
  y: number;
  near: boolean;
}

/** 課題のページでは遠くのドット、解決のページではアバターになる。同じ layoutId で、ページをまたいで動く */
export function Person({ id, x, y, near }: Props) {
  return (
    <motion.div
      layoutId={`person-${id}`}
      className="person"
      style={{ left: x - PERSON_SIZE / 2, top: y - PERSON_SIZE / 2, width: PERSON_SIZE, height: PERSON_SIZE }}
      transition={{ type: "spring", stiffness: 28, damping: 12 }}
    >
      <motion.span
        className="person-dot"
        initial={{ opacity: near ? 1 : 0 }}
        animate={{ opacity: near ? 0 : 1 }}
        transition={{ duration: 0.6, ease: steps }}
      />
      <motion.div
        className="person-avatar"
        initial={{ opacity: 0 }}
        animate={{ opacity: near ? 1 : 0 }}
        transition={{ duration: 0.6, ease: steps }}
      >
        <Avatar publicKey={id} scale={7} crop="bust" bob={near} />
      </motion.div>
    </motion.div>
  );
}
