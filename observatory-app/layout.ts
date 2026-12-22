import type { Row } from "./science";
// Coordinates on the two linen screens, in original art pixels. Keep a
// clear space around the magnified claim, including when all 300 pass.
export const focus = { x: 762, y: 326, r: 49 };
function screen(front: boolean) {
  const positions: { x: number; y: number }[] = [];

  if (!front) {
    // Start in the exposed crescent between the frame and the near screen.
    for (let band = 0; band < 15; band++) {
      const rx = 176 - 8 * band,
        ry = 221 - 8 * band;
      let a = Math.PI + 0.045 + (band % 2) * 0.02;
      while (a < 5.2) {
        const x = 612 + rx * Math.cos(a),
          y = 287 + ry * Math.sin(a);
        if (((x - 760) / 216) ** 2 + ((y - 350) / 260) ** 2 > 1 && y < 290)
          positions.push({ x, y });
        a += 8.4 / Math.hypot(rx * Math.sin(a), ry * Math.cos(a));
      }
    }
  } else {
    for (let j = 0; j < 34; j++) {
      for (let i = -12; i <= 12; i++) {
        const x = 764 + 14 * (i + (j % 2) * 0.5);
        const y = 539 - j * 12.7 - 29 * ((x - 764) / 126) ** 2;
        if (
          ((x - 764) / 155) ** 2 + ((y - 352) / 196) ** 2 <= 1 &&
          Math.hypot(x - focus.x, y - focus.y) > 77
        )
          positions.push({ x, y });
      }
    }
  }
  return positions;
}
const trays = [screen(false), screen(true)];
export function slots(rows: Row[], agent: boolean) {
  const groups = [
    rows.filter((c) => !c.inReport),
    rows.filter((c) => c.inReport),
  ];
  if (agent) for (const g of groups) g.sort((a, b) => a.original - b.original);
  return groups.flatMap((g, side) =>
    g.map((c, i) => ({
      c,
      ...trays[side][i],
      r: side ? 6.3 : 3.4,
      lit: Math.min(1, -Math.log10(Math.max(1e-10, c.p)) / 4.8),
    })),
  );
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
