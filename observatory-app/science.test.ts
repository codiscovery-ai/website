import { test } from "node:test";
import assert from "node:assert/strict";
import {
  audit,
  simulate,
  initial,
  decide,
  read,
  encode,
  type State,
} from "./science.ts";
const batch = simulate(1);
test("opening counts and claims", () => {
  for (const [light, rule, n, t] of [
    ["explore", "agent", 60, 55],
    ["fresh", "agent", 60, 55],
    ["explore", "individual", 233, 73],
    ["explore", "by", 79, 66],
    ["fresh", "individual", 86, 73],
    ["fresh", "by", 63, 63],
  ] as const) {
    const r = audit(batch, { ...initial, light, rule });
    assert.deepEqual([r.n, r.stats?.good], [n, t]);
  }
  const { rows } = audit(batch, { ...initial, rule: "by", light: "fresh" });
  assert.deepEqual([rows[1].id, rows[62].id, rows[63].id], [9, 257, 216]);
  assert.equal(batch[8].original, 81);
  assert.equal(batch[77].original, 33);
  assert.ok(Math.abs(batch[77].fresh.p - 0.768) < 0.001 && !batch[77].truth);
});
test("step up, ties, unknown, all, none, invalid", () => {
  const run = (p: number[], rule: State["rule"] = "by") =>
    decide(
      p.map((p, i) => ({ p, id: 4 - i, agent: false })),
      rule,
      5,
    );
  const p = [0.007, 0.011, 0.04, 0.6];
  assert.equal(run(p).n, 2);
  assert.equal(run(p, "individual").n, 3);
  assert.equal(run(p).stats, null);
  assert.deepEqual(
    run([0, 0]).rows.map((c) => c.id),
    [3, 4],
  );
  assert.equal(run([0, 0]).n, 2);
  assert.equal(run([1]).n, 0);
  assert.throws(() => run([NaN]));
  assert.throws(() => audit(batch.slice(1), initial));
});
test("seed and URL", () => {
  assert.deepEqual(batch, simulate(1));
  assert.deepEqual(read(encode(initial)), initial);
  assert.equal(read("?v=2"), null);
});

import { slots } from "./layout.ts";
test("both linen screens can place the full frozen batch without losing IDs", () => {
  const r = audit(batch, initial);
  for (const inReport of [false, true]) {
    const positions = slots(
      r.rows.map((c) => ({ ...c, inReport })),
      false,
    );
    assert.equal(new Set(positions.map((p) => [p.x, p.y].join(","))).size, 300);
    assert.ok(
      positions.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    );
  }
});
