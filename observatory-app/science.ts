export type Light = "explore" | "fresh";
export type Rule = "agent" | "individual" | "by";
export type State = {
  seed: number;
  light: Light;
  rule: Rule;
  q: number;
  truth: boolean;
  pin: number;
};
export const initial: State = {
  seed: 1,
  light: "explore",
  rule: "agent",
  q: 5,
  truth: false,
  pin: 78,
};
export function read(search: string): State | null {
  const u = new URLSearchParams(search),
    run = u.get("run") ?? "demo-01",
    seed = run === "demo-01" ? 1 : Number(run);
  const light = u.get("light") ?? "explore",
    rule = u.get("rule") ?? "agent",
    q = Number(u.get("q") ?? 5),
    pin = Number(u.get("claim") ?? 78);
  if (
    (u.get("v") ?? "1") !== "1" ||
    !Number.isInteger(seed) ||
    seed < 1 ||
    seed >= 2147483647 ||
    !["explore", "fresh"].includes(light) ||
    !["agent", "individual", "by"].includes(rule) ||
    ![1, 5, 10].includes(q) ||
    !Number.isInteger(pin) ||
    pin < 1 ||
    pin > 300 ||
    !["0", "1"].includes(u.get("truth") ?? "0")
  )
    return null;
  return {
    seed,
    light: light as Light,
    rule: rule as Rule,
    q,
    pin,
    truth: u.get("truth") === "1",
  };
}
export const idText = (id: number) => String(id).padStart(3, "0");
export function encode(s: State) {
  return (
    "?v=1&run=" +
    (s.seed === 1 ? "demo-01" : s.seed) +
    "&light=" +
    s.light +
    "&rule=" +
    s.rule +
    "&q=" +
    String(s.q).padStart(2, "0") +
    "&claim=" +
    idText(s.pin) +
    (s.truth ? "&truth=1" : "")
  );
}
// Direct normal survival function via the continued fraction for the Mills ratio.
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
  for (let i = 160; i > 0; i--) t = i / (z + t);
  return Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI) / (z + t);
}
export function simulate(seed: number) {
  const u = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  function sample(signal: boolean) {
    const dots = Array.from(
      { length: 50 },
      () =>
        Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()) +
        (signal ? 0.58 : 0),
    );
    const mean = dots.reduce((a, b) => a + b) / 50;
    return { dots, mean, p: tail(mean * Math.sqrt(50)), signal };
  }
  const frozen = Array.from({ length: 300 }, (_, i) => {
    const planted = u() < 0.26,
      index = Math.floor(24 * u());
    const attempts = Array.from({ length: 24 }, (_, j) =>
      sample(planted && j === index),
    );
    const explore = attempts.reduce((a, b) => (a.mean > b.mean ? a : b));
    return {
      id: i + 1,
      explore,
      means: attempts.map((a) => a.mean),
      truth: explore.signal,
      original: 0,
    };
  });
  [...frozen]
    .sort((a, b) => b.explore.mean - a.explore.mean)
    .forEach((c, i) => (c.original = i + 1));
  return frozen.map((c) => ({
    ...c,
    agent: c.original <= 60,
    fresh: sample(c.truth),
  }));
}
export type Claim = ReturnType<typeof simulate>[number];
export function decide<
  T extends { id: number; p: number; agent: boolean; truth?: boolean },
>(claims: T[], rule: Rule, q: number, m = claims.length) {
  if (
    !m ||
    claims.length !== m ||
    new Set(claims.map((c) => c.id)).size !== m ||
    claims.some((c) => !Number.isFinite(c.p) || c.p < 0 || c.p > 1) ||
    !(q > 0 && q <= 100)
  )
    throw Error("Invalid or incomplete batch");
  const sorted = [...claims].sort((a, b) => a.p - b.p || a.id - b.id);
  let h = 0,
    k = 0;
  for (let i = 1; i <= m; i++) h += 1 / i;
  const slope = q / 100 / (m * h);
  sorted.forEach((c, i) => {
    if (c.p <= (i + 1) * slope) k = i + 1;
  });
  const rows = sorted.map((c, i) => ({
    ...c,
    rank: i + 1,
    inReport:
      rule === "agent" ? c.agent : rule === "individual" ? c.p <= 0.05 : i < k,
  }));
  const selected = rows.filter((c) => c.inReport),
    n = selected.length;
  const good = selected.filter((c) => c.truth).length;
  const stats = rows.every((c) => typeof c.truth === "boolean")
    ? {
        good,
        bad: n - good,
        fdp: (n - good) / Math.max(n, 1),
        missed: rows.filter((c) => c.truth && !c.inReport).length,
      }
    : null;
  return {
    rows,
    n,
    stats,
    slope,
    k,
    cut: rule === "agent" ? null : rule === "individual" ? 0.05 : k * slope,
  };
}
export function audit(batch: Claim[], s: State) {
  return decide(
    batch.map((c) => ({ ...c, p: c[s.light].p })),
    s.rule,
    s.q,
    300,
  );
}
export type Result = ReturnType<typeof audit>;
export type Row = Result["rows"][number];
