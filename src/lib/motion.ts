import type { Transition } from "motion/react";

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 36,
  mass: 0.8,
};

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 34,
};

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
