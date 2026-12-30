import assert from "node:assert/strict";
import test from "node:test";
import {
  agentWidth,
  agentX,
  at,
  brick,
  claim,
  floor,
  round,
} from "./audited-discovery/loop.ts";

type Box = [number, number, number, number];
const apart = (a: Box, b: Box) =>
  a[1] <= b[0] + 1e-6 ||
  b[1] <= a[0] + 1e-6 ||
  a[3] <= b[2] + 1e-6 ||
  b[3] <= a[2] + 1e-6;

test("nothing in Figure 1 passes through anything else", () => {
  const data: Box = [at.data - 1.1, at.data + 1.1, floor, 2.2],
    rack: Box[] = [-1.89, 1.89].map((x) => [
      at.rack + x - 0.08,
      at.rack + x + 0.08,
      0,
      1.06,
    ]);
  for (const audited of [false, true])
    for (let t = 0; t < round; t += 0.01) {
      const x = agentX(audited, t),
        agent: Box = [x - agentWidth / 2, x + agentWidth / 2, floor, 2.1],
        claims = [0, 1, 2, 3, 4, 5]
          .map((k) => claim(audited, k, t))
          .filter((c) => c.size > 0)
          .map(({ x, y, size }): Box => {
            const w = (brick.w * size) / 2,
              h = (brick.h * size) / 2;
            return [x - w, x + w, y - h, y + h];
          });
      const all = [data, agent, ...rack, ...claims];
      all.forEach((a, i) =>
        all
          .slice(i + 1)
          .forEach((b, j) =>
            assert.ok(
              apart(a, b),
              `panel ${audited}, ${t.toFixed(2)} s: ${i} and ${i + 1 + j} ${a.map((v) => v.toFixed(2))} | ${b.map((v) => v.toFixed(2))}`,
            ),
          ),
      );
    }
});
