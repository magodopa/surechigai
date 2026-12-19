const STEPS = 5;

/** ドット絵らしく、なめらかにせず段階的に動かす */
export const steps = (t: number) => Math.floor(t * STEPS) / STEPS;
