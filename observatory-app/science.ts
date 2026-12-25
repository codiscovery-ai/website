// The simulated world behind The Iris. Every idea is lit by two lamps. You move
// the first until things shine, so luck gets many tries. The second gives one look.
import { blades, pour, R, step } from "./physics.ts";

// Normal survival function: a series near zero, then a continued fraction.
function tail(z: number): number {
  if (z < 0) return 1 - tail(-z);
  if (z < 1.5) {
    let t = z,
      sum = t;
    for (let i = 1; i <= 30; i++) {
      t *= (z * z) / (2 * i + 1);
      sum += t;
    }
    return 0.5 - (sum * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI);
  }
  let t = 0;
  for (let i = 60; i > 0; i--) t = i / (z + t);
  return Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI) / (z + t);
}
export const ideas = 150,
  full = 6,
  opening = 67025;
const looks = 4,
  part = 0.3;
const share = 0.15;

export type Place = [number, number];
const golden = 2.39996323;
const spiral = (i: number, pitch: number): Place => {
  const d = pitch * Math.sqrt(i + 0.5);
  return [d * Math.cos(i * golden), d * Math.sin(i * golden)];
};
export const stands = Array.from({ length: 60 }, (_, i) =>
  spiral(i, 1 / Math.sqrt(60)),
);
export const pitch = 0.075;
export const seats = Array.from({ length: ideas }, (_, i) => spiral(i, pitch));
export const spots = (() => {
  const all = pour(ideas);
  while (step(all, ...blades));
  return all.map(({ x, y }): Place => [x / R, y / R]);
})();
export const beyond = ([x, y]: Place, i: number, n: number): Place => {
  if (i < n) return [x, y];
  const d = Math.hypot(x, y),
    near = pitch * Math.sqrt(n + 0.5),
    far = pitch * Math.sqrt(ideas - 0.5),
    k = 1 + (0.085 * (far - d)) / (far - near) / d;
  return [x * k, y * k];
};
export const openFor = (n: number) => Math.sqrt(n / ideas);
export const through = (open: number) =>
  Math.min(ideas, Math.floor(ideas * open * open + 1e-6));
// Every world draws the same numbers from a seed, so moving one control changes
// only what that control stands for.
export function simulate(seed: number) {
  const u = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  const normal = () =>
    Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
  return Array.from({ length: ideas }, (_, id) => {
    const real = u() < share,
      strength = u() < 0.6 ? 3.5 + 2.5 * u() : 0.3 + 1.5 * u(),
      bend = 0.1 + 2.2 * u() ** 2,
      effect = real ? strength : 0;
    return {
      id,
      real,
      first: Array.from(
        { length: looks * stands.length },
        () => bend * normal() + part * effect,
      ),
      second: normal() + effect,
    };
  });
}
export type Idea = ReturnType<typeof simulate>[number];
// The world on the page. The first ball in is the one that lights best under the
// lamp right above it, so the visitor sees at once what light means.
export function world() {
  const all = simulate(opening),
    by = rank(all.map((c) => c.second)),
    [real, lucky] = [all[by[5]], all[by[18]]],
    lit = all.map(({ first }) =>
      Math.max(
        ...middle.flatMap((s) => first.slice(s * looks, (s + 1) * looks)),
      ),
    ),
    best = lit.indexOf(Math.max(...lit));
  [all[0], all[best]] = [all[best], all[0]];
  // Placed by hand: under the second lamp the sixth brightest is luck.
  [real.second, lucky.second] = [lucky.second, real.second];
  return all.map((idea, id) => ({ ...idea, id }));
}

export const middle = [0, 1, 2];
const reach = stands.map(([x, y], s) =>
  spots.map(
    ([a, b], id) =>
      (!id && middle.includes(s)) || Math.hypot(a - x, b - y) < 0.52,
  ),
);
export const swept = (all: Idea[], seen: number[]) =>
  all.map(({ id, first }) =>
    seen.reduce(
      (z, s) =>
        reach[s][id]
          ? Math.max(z, ...first.slice(s * looks, (s + 1) * looks))
          : z,
      0,
    ),
  );

export const glow = (z: number) =>
  Math.min(1, Math.max(0, (z + 1) / (full + 1)) ** 1.3);

// The lamps brighten every ball, most of all where luck starts to mix in. It never
// changes the order.
export const lift = (z: number) =>
  z + 1.6 * Math.exp(-(((z - 2.3) / 1.6) ** 2));

export const rank = (z: number[]) =>
  z.map((_, id) => id).sort((a, b) => z[b] - z[a] || a - b);

// Benjamini and Yekutieli: the largest p-value cutoff that keeps the expected
// share of false reports below q, whatever the dependence between tests.
export function auditCut(p: number[], q: number) {
  let h = 0,
    cut = 0;
  for (let i = 1; i <= p.length; i++) h += 1 / i;
  [...p]
    .sort((a, b) => a - b)
    .forEach((v, i) => {
      const line = (q * (i + 1)) / (p.length * h);
      if (v <= line) cut = line;
    });
  return cut;
}
// Seats for a ranking. A ball may take a nearer seat if its brightness is the
// same to the eye as that seat should have. Anything more, and a bright one could
// be left out at the rim.
const alike = 0.02;
export function seat(order: number[], z: number[], from: Place[]) {
  const at = [...order],
    shine = z.map(glow),
    fits = (id: number, i: number) =>
      Math.abs(shine[id] - shine[order[i]]) <= alike,
    way = (id: number, i: number) =>
      (from[id][0] - seats[i][0]) ** 2 + (from[id][1] - seats[i][1]) ** 2;
  for (let k = 0; k < 12; k++)
    for (let i = 0; i < ideas; i++)
      for (let j = 0; j < i; j++) {
        const [a, b] = [at[i], at[j]];
        if (!fits(a, j) || !fits(b, i)) continue;
        if (way(b, i) + way(a, j) < way(a, i) + way(b, j))
          [at[i], at[j]] = [b, a];
      }
  return at;
}

export function seated(order: number[]) {
  const at: Place[] = [];
  order.forEach((id, i) => (at[id] = seats[i]));
  return at;
}

export const passes = (z: number[], q: number, together: boolean) => {
  const p = z.map(tail),
    cut = together ? auditCut(p, q) : q;
  return p.filter((v) => v <= cut).length;
};
export const luck = (all: Idea[], ids: number[]) =>
  ids.filter((id) => !all[id].real).length;
