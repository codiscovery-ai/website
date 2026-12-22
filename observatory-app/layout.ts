import type { Row } from "./science";
export function slots(rows: Row[], agent: boolean) {
  const groups = [
    rows.filter((c) => !c.inReport),
    rows.filter((c) => c.inReport),
  ];
  if (agent) for (const g of groups) g.sort((a, b) => a.original - b.original);
  return groups.flatMap((g, side) => {
    const cols = Math.ceil(Math.sqrt(g.length * 0.65)),
      step = Math.min(0.39, 2.8 / cols, 4.4 / Math.ceil(g.length / cols));
    return g.map((c, i) => ({
      c,
      x: (side ? 3.32 : -3.32) + ((i % cols) - (cols - 1) / 2) * step,
      z: (Math.floor(i / cols) - (Math.ceil(g.length / cols) - 1) / 2) * step,
      r: step * 0.46,
      lit: Math.min(1, -Math.log10(Math.max(1e-10, c.p)) / 4.8),
    }));
  });
}
export type Frame = {
  points: ReturnType<typeof slots>;
  pin: number;
  fresh: boolean;
  truth: boolean;
  paused: boolean;
  reduced: boolean;
  replay: number;
  skip: number;
};
