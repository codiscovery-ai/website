import { test } from "node:test";
import assert from "node:assert/strict";
import {
  auditCut,
  beyond,
  full,
  glow,
  lift,
  luck,
  middle,
  openFor,
  passes,
  rank,
  seat,
  seated,
  seats,
  simulate,
  spots,
  stands,
  swept,
  through,
  world,
} from "./science.ts";
import {
  blades,
  dt,
  pour,
  R,
  r,
  step,
  type Body,
  linen,
  part,
} from "./physics.ts";

const all = world(),
  one = swept(
    all,
    stands.map((_, i) => i),
  ),
  two = all.map((c) => c.second),
  bright = two.map(lift);
function settle(glass: Body[], [wall, drag]: readonly number[] = blades) {
  let steps = 0,
    near = 1;
  while (step(glass, wall, drag)) {
    assert.ok(++steps * dt < 9, "the glass never comes to rest");
    if (steps % 6) continue;
    glass.forEach((a, i) => {
      for (const b of glass.slice(0, i))
        if (a.wait <= 0 && b.wait <= 0)
          near = Math.min(
            near,
            Math.hypot(a.x - b.x, a.y - b.y, a.h - b.h) / (2 * r),
          );
    });
  }
  return { time: steps * dt, near };
}
test("glass is poured and gathered without overlap, and then lies still", () => {
  const glass = pour(150);
  assert.ok(settle(glass).near > 0.9);
  const first = seat(rank(one), one, spots),
    then = seat(rank(bright), bright, seated(first)),
    last = seat(rank(two), two, seated(then));
  for (const order of [first, then, last]) {
    order.forEach((id, i) => {
      const [x, y] = beyond(seats[i], i, order === last ? 18 : 150);
      glass[id].goal = [R * x, R * y];
    });
    const { time, near } = settle(glass);
    assert.ok(near > 0.9, "overlap " + near);
    assert.ok(time < 5, "takes " + time);
    for (const b of glass) assert.deepEqual([b.x, b.y, b.h], [...b.goal!, 0]);
  }
});
test("the circle of the limit holds exactly the ones that pass", () => {
  for (let n = 1; n <= 60; n++) {
    const at = seats.map((p, i) => beyond(p, i, n)),
      circle = (0.976 * openFor(n) + 0.86 * r) / R;
    at.forEach(([x, y], i) =>
      assert.equal(
        Math.hypot(x, y) < circle,
        i < n,
        "limit " + n + " ball " + i,
      ),
    );
    at.forEach(([x, y], i) => {
      for (const [a, b] of at.slice(0, i))
        assert.ok(Math.hypot(a - x, b - y) > (2.02 * r) / R, "touch at " + n);
    });
  }
});
test("gathering leaves nothing bright behind, however the lamp was moved", () => {
  let seed = 7;
  const u = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  const brightestInside = (order: number[], z: number[]) => {
    let least = 1;
    for (const id of order) {
      assert.ok(glow(z[id]) <= least + 0.041, "a brighter one lies outside");
      least = Math.min(least, glow(z[id]));
    }
  };
  for (let run = 0; run < 100; run++) {
    const seen = stands.map((_, i) => i).filter(() => u() < 0.5 + run / 200),
      z = swept(all, seen).map(lift),
      first = seat(rank(z), z, spots),
      then = seat(rank(bright), bright, seated(first));
    brightestInside(first, z);
    brightestInside(then, bright);
    const last = seat(rank(two), two, seated(then));
    assert.deepEqual(
      new Set(last.slice(0, 18)),
      new Set(rank(two).slice(0, 18)),
    );
  }
});
test("in every tray the real glass rolls left and the luck right", () => {
  for (const [real, bad] of [
    [6, 22],
    [20, 9],
    [17, 1],
    [23, 127],
  ]) {
    const glass = pour(real + bad);
    settle(glass, linen);
    const mixed = glass.map((_, i) => glass[(i * 11) % glass.length]);
    part(mixed.slice(0, real), mixed.slice(real));
    const { time, near } = settle(glass, linen);
    assert.ok(near > 0.9 && time < (bad < 50 ? 4 : 8), near + " " + time);
    for (const b of glass) assert.deepEqual([b.x, b.y, b.h], [...b.goal!, 0]);
    if (bad < 50)
      mixed.forEach((b, i) => assert.ok(i < real ? b.x < -0.1 : b.x > 0.1));
  }
});
test("the ring lets through exactly what it says, up to all of them", () => {
  for (let n = 0; n <= 150; n++) assert.equal(through(openFor(n)), n);
  assert.equal(openFor(150), 1);
});
test("the story told on the page", () => {
  assert.ok(glow(swept(all, middle)[0]) > 0.8);
  assert.equal(all.filter((c) => c.real).length, 23);
  const eye = rank(one);
  assert.equal(luck(all, eye.slice(0, 5)), 4);
  assert.equal(luck(all, eye.slice(0, 28)), 22);
  const by = rank(two);
  assert.deepEqual(rank(bright), by);
  assert.equal(passes(two, 0.05, false), 29);
  assert.equal(luck(all, by.slice(0, 29)), 9);
  assert.equal(passes(two, 0.05, true), 18);
  assert.equal(luck(all, by.slice(0, 5)), 0);
  for (let n = 6; n <= 18; n++) assert.equal(luck(all, by.slice(0, n)), 1);
});
test("choosing by eye cannot beat the audit", () => {
  const by = rank(two),
    shine = by.map((id) => glow(bright[id]));
  // The next five balls after the audit's limit are all luck, and the last real
  // one comes only with more than a dozen lucky ones.
  assert.equal(luck(all, by.slice(0, 23)), 5);
  const every = 150 - [...by].reverse().findIndex((id) => all[id].real);
  assert.ok(luck(all, by.slice(0, every)) > 12);
  // Brightness fades by small steps all the way, so no gap gives the place away.
  const steps = shine.slice(1).map((v, i) => shine[i] - v);
  assert.ok(Math.max(...steps) < 0.075, "a gap of " + Math.max(...steps));
  assert.ok(steps[17] < 0.04, "a gap at the audit's limit");
  assert.ok(shine.filter((v) => v === 1).length <= 2);
  for (let v = 0.1; v < 0.95; v += 0.1)
    assert.ok(
      shine.some((s) => Math.abs(s - v) < 0.05),
      "none near " + v,
    );
  let usual = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const world = simulate(seed),
      z = world.map((c) => c.second),
      n = passes(z, 0.05, true);
    usual += +(luck(world, rank(z).slice(n, n + 5)) >= 3);
  }
  assert.ok(usual > 160, "only " + usual);
});
test("the audit holds its target, but only under a second lamp", () => {
  const worlds = Array.from({ length: 300 }, (_, i) => simulate(i + 1));
  const mean = (lamp: 0 | 1, together: boolean) =>
    worlds.reduce((sum, all) => {
      const z = all.map((c) =>
          lamp ? c.second : Math.max(...c.first.slice(0, 60)),
        ),
        kept = passes(z, 0.05, together);
      return sum + luck(all, rank(z).slice(0, kept)) / Math.max(1, kept) / 300;
    }, 0);
  assert.ok(mean(1, true) < 0.05);
  assert.ok(mean(1, false) > 0.15);
  assert.ok(mean(0, true) > 0.15);
  assert.ok(mean(0, false) > 0.35);
});
test("more light in the collection opens the iris wider", () => {
  const p = [0.0002, 0.0004, ...Array(20).fill(0.5)],
    strong = [...p.slice(0, 2), ...Array(10).fill(0.0001), ...p.slice(12)];
  assert.ok(auditCut(strong, 0.05) > auditCut(p, 0.05));
  assert.ok(auditCut([...p, ...Array(100).fill(0.5)], 0.05) < 0.0004);
});
test("audit steps up, and reports nothing without evidence", () => {
  const p = [0.6, 0.011, 0.04, 0.007],
    cut = auditCut(p, 0.05);
  assert.equal(p.filter((v) => v <= cut).length, 2);
  assert.equal(auditCut([0.9], 0.05), 0);
  assert.equal(auditCut([], 0.05), 0);
});
test("brightness follows evidence", () => {
  for (let z = -3; z < 6; z += 0.1) assert.ok(glow(z + 0.1) >= glow(z));
  assert.ok(glow(-1) === 0 && glow(full) === 1);
});
