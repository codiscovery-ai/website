import * as T from "three";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/hanken-grotesk/index.css";
import "./style.css";
import * as toys from "./toys";
import * as loop from "./loop";
import { at, brick, floor } from "./loop";
import { put, wood } from "./toys";

const $ = <E extends Element = HTMLElement>(q: string) =>
  document.querySelector<E>(q)!;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const part = (p: number, from: number, to: number) =>
  ease((p - from) / (to - from));
const arc = (t: number) => Math.sin(clamp(t) * Math.PI);
const mix = T.MathUtils.lerp;
const near = (now: number, goal: number, dt: number, speed = 7) =>
  now + (goal - now) * (1 - Math.exp(-dt * speed));
const size = (o: T.Object3D, v: number) => {
  o.visible = v > 0.001;
  o.scale.setScalar(Math.max(v, 0.001));
};
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const row = (r: number) => floor + (r + 0.5) * brick.h;

// Which paragraph is being read, as a running number.
function reading(root: string) {
  const steps = [...document.querySelectorAll(root + " .text > div")];
  let q = 0;
  return (dt: number) => {
    const goal = steps.reduce((sum, el) => {
      const box = el.getBoundingClientRect();
      return sum + clamp((innerHeight * 0.72 - box.top) / box.height);
    }, 0);
    q = still || !dt ? goal : near(q, goal, dt, 9);
    steps.forEach((el, i) =>
      el.classList.toggle(
        "on",
        i === Math.min(steps.length - 1, Math.floor(q)),
      ),
    );
    return q;
  };
}
// A point along a path, by distance travelled.
function along(path: [number, number][], t: number) {
  const legs = path
    .slice(1)
    .map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]));
  let d = clamp(t) * legs.reduce((a, b) => a + b),
    i = 0;
  while (i < legs.length - 1 && d > legs[i]) d -= legs[i++];
  const f = d / legs[i];
  return [
    mix(path[i][0], path[i + 1][0], f),
    mix(path[i][1], path[i + 1][1], f),
  ];
}
const figures: (() => void)[] = [];
const attempt = (run: () => void) => figures.push(run);
async function draw() {
  await (window as { opened?: Promise<void> }).opened;
  for (const run of figures) {
    await new Promise((next) => setTimeout(next));
    try {
      run();
    } catch (error) {
      console.warn(error);
      document.documentElement.classList.add("flat"); // no WebGL: the text stands alone
    }
  }
}

// Figure 1. The agent selects its own claims, or an independent audit selects them.
// Both panels share one clock, which starts when the figure is in view and repeats.
let began = 0;
function beat() {
  const now = performance.now() / 1000;
  if (still) return 4.5;
  if (
    !began &&
    $("#monolithic").getBoundingClientRect().top < innerHeight * 0.65
  )
    began = now;
  return began && (now - began) % loop.round;
}
for (const audited of [false, true])
  attempt(() => {
    const agent = toys.agent(),
      rack = toys.rack(3.62, 2 * brick.h + 0.04),
      claims = [0, 1, 2, 3, 4, 5].map(() => toys.block()),
      boards = (audited ? [0] : [0, 1]).map((i) => {
        const toy = toys.board(wood.maple);
        toy.scale.setScalar(0.81);
        toy.position.set(at.data, floor + i, 0);
        return toy;
      }),
      base = (from: number, to: number, color: string) => {
        const toy = toys.tray(to - from, 1.9, color);
        toy.position.x = (from + to) / 2;
        return toy;
      };
    agent.scale.setScalar(2);
    rack.position.x = at.rack;
    const s = toys.stage(
      $(audited ? "#audited .scene" : "#monolithic .scene"),
      () => {
        const t = beat(),
          x = loop.agentX(audited, t);
        agent.position.set(x, floor, 0);
        agent.head.rotation.y = mix(
          -0.5,
          0.5,
          part(t, 0.5, 0.95) - part(t, 5.5, 5.9),
        );
        claims.forEach((toy, k) => {
          const c = loop.claim(audited, k, t);
          toy.position.set(c.x, c.y, 0);
          size(toy, c.size);
          toy.show(c.done ? (k < 3 ? "real" : "false") : "open");
        });
        return { x: 0, h: 4.7, w: 15.6, floor: 0.8 };
      },
    );
    s.scene.add(agent, rack, ...boards, ...claims);
    s.label(
      audited ? "Exploration data" : "All data",
      at.data,
      audited ? 1.27 : 2.27,
      0,
      "up slim",
    );
    s.label("The agent explores", -4.1, -0.18);
    s.label(
      `Reported claims, ${audited ? "0.5" : "48"}% false`,
      at.rack,
      -0.18,
    );
    s.label(
      audited ? "The audit selects" : "The same agent selects",
      at.gate,
      -0.18,
      0,
      "slim",
    );
    if (!audited) return void s.scene.add(base(-7.4, 3.1, wood.birch));
    const gate = new T.Group(),
      held = toys.board(wood.walnut);
    held.position.set(0, 2.1, 0.98);
    gate.add(toys.gate(), held);
    gate.position.set(at.gate, floor, 0);
    gate.scale.setScalar(0.81);
    s.scene.add(base(-7.4, -0.1, wood.birch), base(0, 3.1, wood.walnut), gate);
    s.label("Withheld data", at.gate, 3.22, 0, "up");
  });

// Figure 2. Split, register, test, then compare each ranked p-value with the limit for its rank.
attempt(() => {
  const host = $("#method .scene"),
    figure = $("#method figure"),
    read = reading("#method"),
    // The rank of each candidate, in the order it is tested. Two lanes are enough to sort them.
    order = [2, 0, 5, 1, 7, 3, 8, 4, 6],
    front = [2, 5, 7, 8],
    values = [0.1, 0.26, 0.45, 0.8, 2.35, 2.6, 2.85, 3.15, 3.4],
    // Benjamini–Yekutieli limits grow in proportion to rank.
    limit = (rank: number) => 0.35 * (rank + 1),
    small = 0.86,
    top = floor + brick.h * small,
    data = -7.45,
    home = -3.9,
    gateX = 1,
    peg = (i: number) => 5 + i * 1.08,
    // Step, then where the camera looks and how wide.
    views = [
      [0, -3.4, 15.2],
      [1.9, -3.4, 15.2],
      [2.45, 6.3, 16.4],
      [3.02, 6.3, 16.4],
      [3.3, 9.95, 12.4],
      [4, 9.95, 12.4],
    ];
  const seen = toys.board(wood.maple),
    held = [toys.board(wood.maple), toys.board(wood.walnut)],
    gate = toys.gate(),
    agent = toys.agent(),
    lens = toys.lens(),
    rack = toys.rack(3.62, 3 * brick.h + 0.04),
    lid = put(toys.slab(3.94, 0.14, 1.06, 0.04), wood.walnut),
    path = toys.tray(5.5, 1.9, wood.walnut),
    shelf = toys.tray(10.1, 1.9, wood.walnut),
    marks = values.map((_, i) =>
      put(
        toys.slab(0.98, 0.075, 0.075, 0.03),
        wood.walnut,
        peg(i),
        top + limit(i),
        0.5,
      ),
    );
  const blocks = order.map((rank, k) => {
    const post = put(
      new T.BoxGeometry(0.4, 1, 0.3).translate(0, 0.5, 0),
      wood.honey,
    );
    return { toy: toys.block(), post, rank, k };
  });
  const plain = blocks.map((o) => [o.toy.material, o.post.material]),
    pale = toys.paint(wood.birch);
  seen.position.x = data;
  gate.position.x = gateX;
  path.position.x = 1.2;
  shelf.position.x = 9.05;
  rack.position.x = lid.position.x = home;
  agent.position.x = -9.85;
  agent.scale.setScalar(1.7);
  agent.head.rotation.y = 0.5;
  const s = toys.stage(host, (dt, t) => {
    const q = read(dt),
      split = part(q, 0.35, 0.55),
      move = part(q, 0.55, 0.85);
    figure.dataset.step = String(q > 3.24 ? 4 : Math.min(3, Math.floor(q)));
    held.forEach((toy, i) => {
      toy.visible = split < 0.5 !== !!i;
      toy.rotation.y = (split + i) * Math.PI;
      toy.position.set(
        mix(data, gateX, move),
        mix(1.21 + split * 0.5, 2.1, move) + arc(move) * 1.1,
        mix(0, 0.98, clamp(move * 4)),
      );
    });
    size(lens, 0.66 * (part(q, 0.95, 1.05) - part(q, 1.8, 1.92)));
    lens.position.set(
      data + Math.sin(q * 9 + t * 0.7) * 0.75,
      0.92 + Math.sin(q * 6 + t * 0.5) * 0.06,
      0.6,
    );
    const away = 5 * part(q, 3.05, 3.25);
    path.position.x = 1.2 - away;
    gate.position.x = gateX - away;
    held[1].position.x -= away;
    shelf.visible = q > 1.9;
    const shut = part(q, 1.74, 1.86) - part(q, 1.92, 2.03);
    size(lid, part(q, 1.68, 1.76) - part(q, 1.98, 2.06));
    lid.position.y = 3 * brick.h + 0.25 + (1 - shut) * 1.3;
    rack.position.x = home - 6 * part(q, 2.62, 2.75);
    for (const { toy, post, rank, k } of blocks) {
      const start = 1 + k * 0.058,
        born = part(q, start, start + 0.2),
        from = 2.05 + (8 - k) * 0.055,
        lift = part(q, from, from + 0.13),
        slide = clamp((q - from - 0.13) / 0.25),
        sorted = part(q, 3.07, 3.2),
        x0 = home + ((k % 3) - 1) * 1.17,
        y0 = row(Math.floor(k / 3)),
        // Over the side of the rack, never through it.
        [x, y] = lift
          ? along(
              [
                [x0, y0],
                [x0, 2.2],
                [-0.98, 2.2],
                [-0.98, row(0)],
              ],
              lift,
            )
          : along(
              [
                [data, 1.6],
                [data, 2.2],
                [x0, 2.2],
                [x0, y0],
              ],
              born,
            );
      const scale = mix(1, small, slide),
        over = q > 3.44 && rank > 3;
      toy.position.set(
        slide ? mix(mix(-0.98, peg(k), slide), peg(rank), sorted) : x,
        slide ? floor + (brick.h * scale) / 2 : y,
        (front.includes(rank) ? 0.47 : -0.47) *
          (part(q, 3.01, 3.07) - part(q, 3.2, 3.26)),
      );
      size(toy, clamp(born * 5) * scale);
      post.position.set(toy.position.x, top, toy.position.z);
      post.scale.y = Math.max(
        0.001,
        values[rank] * part(q, from + 0.38, from + 0.5),
      );
      post.visible = q > from + 0.38;
      toy.material = over ? pale : plain[k][0];
      post.material = over ? pale : plain[k][1];
    }
    marks.forEach((toy, i) => {
      const u = part(q, 3.24 + i * 0.018, 3.3 + i * 0.018);
      toy.visible = u > 0;
      toy.scale.x = Math.max(u, 0.001);
    });
    const i = Math.max(0, views.findIndex(([at], n) => n && q <= at) - 1),
      [a, b] = [views[i], views[i + 1]],
      f = part(q, a[0], b[0]);
    return {
      x: mix(a[1], b[1], f),
      h: 6.1,
      w: mix(a[2], b[2], f),
      floor: host.clientWidth < 620 ? 0.7 : 0.77,
    };
  });
  s.scene.add(
    seen,
    ...held,
    gate,
    agent,
    lens,
    rack,
    lid,
    path,
    shelf,
    ...marks,
    ...blocks.flatMap((o) => [o.toy, o.post]),
  );
  const tag = (html: string, steps: string, x: number, y = -0.35, kind = "") =>
    (s.label(html, x, y, 0, kind).el.dataset.at = steps);
  tag("Agent", "01", agent.position.x);
  tag("Exploration split<br><i>D</i><sub>exp</sub>", "01", data, -0.35, "slim");
  tag("Candidate list<br><i>C</i>", "012", home);
  tag("Holdout <i>D</i><sub>audit</sub>", "012", gateX, 4.4);
  tag("Independent audit", "012", gateX);
  tag("Reported claims <i>R</i>", "4", peg(1.5), -0.72);
  tag("Not reported", "4", peg(6), -0.72);
  tag("Limit for each rank", "4", peg(0.6), 1.85, "up");
  tag("Height: <i>p</i>-value on the holdout", "234", peg(1.6), 4.2);
  values.forEach((_, i) => {
    const { el } = s.label(
      i ? String(i + 1) : "Rank 1",
      peg(i),
      -0.2,
      0,
      "rank",
    );
    el.dataset.at = "4";
  });
});

// Figure 3. Where the planted relationships are.
attempt(() => {
  const names = [
      ["fly", "Fly connectivity<br><small>11,158 cell types</small>"],
      ["health", "Health<br><small>14,732 adults</small>"],
      ["galaxies", "Astronomy<br><small>639,531 galaxies</small>"],
      ["materials", "Superconductors<br><small>15,542 compounds</small>"],
      ["synthetic", "Synthetic<br><small>simulated data</small>"],
    ] as const,
    discs = names.map(([key]) => {
      const toy = toys.token(key);
      toy.rotation.y = -0.32;
      return toy;
    });
  const host = $("#evaluation .scene");
  const s = toys.stage(host, (dt) => {
    const small = host.clientWidth < 620;
    s.floor.visible = !small;
    discs.forEach((toy, i) => {
      // Five in a row, or three above two.
      const x = small ? (i < 3 ? i - 1 : i - 3.5) * 3.7 : (i - 2) * 3,
        y = small && i < 3 ? 3.9 : 0;
      toy.position.set(x, y + 0.94, 0);
      tags[i].set(x, y - 0.3, 0);
      const dx = s.pointer.x * 7 - toy.position.x,
        goal = Math.abs(dx) < 3 ? clamp(dx * 0.5, -0.6, 0.6) : -0.32;
      toy.rotation.y = near(toy.rotation.y, goal, dt, 5);
    });
    return small
      ? { x: 0, h: 8, w: 11.4, floor: 0.8 }
      : { x: 0, h: 3.6, w: 15.4, floor: 0.68 };
  });
  s.scene.add(...discs);
  const tags = names.map(([, name]) => s.label(name).at);
});

// Figure 4. A real planted effect and two real reported claims: NHANES, Sparse, seed 1, Claude Code (Opus) run 1.
attempt(() => {
  const host = $("#data .scene"),
    read = reading("#data"),
    wide = 1.9,
    names = [
      "Body mass<br>index",
      "Waist<br>circumference",
      "Told<br>overweight",
      "Total<br>cholesterol",
      "Triglycerides",
    ],
    at = [-4.25, -2.35, 0.45, 2.35, 4.25],
    top = 5 * brick.h,
    level = (r: number) => (r + 0.5) * brick.h,
    // Where each participant's row goes, separately for each group of columns.
    moved = [
      [2, 4, 1, 0, 3],
      [3, 1, 4, 2, 0],
    ],
    yes = [1, 3],
    tones = [wood.birch, wood.oak, wood.maple, wood.honey, wood.sand];
  const slat = (w: number, tone: string) =>
      put(toys.slab(w - 0.03, brick.h - 0.02, 0.6, 0.04), tone),
    rows = moved.flatMap((order, g) =>
      order.map((to, i) => {
        const toy = slat(2 * wide, tones[i]),
          rule = put(new T.BoxGeometry(0.02, brick.h - 0.08, 0.01), "#8a6242");
        rule.position.z = 0.302;
        toy.add(rule);
        return { toy, g, i, to };
      }),
    ),
    fresh = moved[1].map((to, i) => ({ toy: slat(wide, tones[i]), to })),
    rods = yes.map((i) => {
      const toy = toys.dowel(1.5, 0.07, wood.walnut);
      toy.position.set(3.3, level(moved[1][i]), 0.38);
      return toy;
    });
  // A claim bridges the two columns that it relates.
  const claim = (from: number, to: number, high: number) => {
      const g = new T.Group(),
        toy = toys.block(),
        half = (to - from) / 2,
        bar = toys.dowel(half * 2, 0.045, wood.walnut);
      for (const x of [-half, half]) {
        const leg = toys.dowel(high, 0.045, wood.walnut);
        leg.rotation.z = Math.PI / 2;
        leg.position.set(x, high / 2, 0);
        g.add(leg);
      }
      toy.position.y = bar.position.y = high;
      g.add(bar, toy);
      g.position.set((from + to) / 2, top, 0);
      return { g, toy };
    },
    planted = claim(at[3], at[4] - 0.3, 1.05),
    chance = claim(at[1], at[4] + 0.3, 2.15);
  const s = toys.stage(host, (dt) => {
    const q = read(dt),
      apart = part(q, 1.08, 1.2),
      mixed = clamp((q - 1.2) / 0.4);
    host.dataset.step = String(Math.min(4, Math.floor(q)));
    answers.forEach(({ el, at: spot }, i) => {
      spot.y = level(moved[1][i] * +(mixed > 0.5) + i * +(mixed <= 0.5));
      spot.x = at[2];
      el.style.opacity = String(+(mixed === 0 || mixed === 1));
    });
    // On a narrow screen every other name drops a line.
    const small = host.clientWidth < 620;
    heads[1].y = heads[3].y = small ? -1.25 : -0.25;
    told.at.x = small ? 2.5 : 3.15;
    heads[0].x = at[0] + (1 - apart) * 0.9;
    heads[1].x = at[1] + (1 - apart) * 0.9;
    for (const { toy, g, i, to } of rows)
      toy.position.set(
        g ? 1.4 : -3.3 + (1 - apart) * 0.9,
        level(mix(i, to, part(mixed, 0.3, 0.7))),
        i * 0.62 * (part(mixed, 0, 0.3) - part(mixed, 0.7, 1)),
      );
    for (const { toy, to } of fresh) {
      const u = part(q, 2.06 + to * 0.05, 2.28 + to * 0.05);
      toy.position.set(at[4] + (1 - u) * 2.2, level(to), 0);
      size(toy, clamp(u * 3));
    }
    const seen = part(q, 2.5, 2.62) - part(q, 3, 3.06) + part(q, 4.02, 4.14);
    for (const rod of rods) size(rod, seen);
    size(planted.g, part(q, 3.1, 3.24));
    size(chance.g, part(q, 3.24, 3.38));
    planted.toy.show(q > 4.18 ? "real" : "open");
    chance.toy.show(q > 4.26 ? "false" : "open");
    return { x: -0.5, h: small ? 8 : 7.3, w: 12.8, floor: small ? 0.7 : 0.8 };
  });
  s.scene.add(
    ...rows.map((o) => o.toy),
    ...fresh.map((o) => o.toy),
    ...rods,
    planted.g,
    chance.g,
  );
  const tag = (html: string, steps: string, x: number, y: number, kind = "") =>
    (s.label(html, x, y, 0, kind).el.dataset.at = steps);
  const heads = names.map((name, i) => {
    const head = s.label(name, at[i], -0.25);
    head.el.dataset.at = i < 4 ? "01234" : "234";
    return head.at;
  });
  const answers = tones.map((_, i) =>
    s.label(yes.includes(i) ? "yes" : "no", 0, 0, 0, "mid"),
  );
  tag("One adult", "0", -5.35 + 0.9, level(4), "end");
  const told = s.label("If told overweight", 3.15, top + 1.8);
  told.el.dataset.at = "34";
  tag("If globulin is high", "34", 1.1, top + 2.92);
});

draw();

const button = $<HTMLButtonElement>("#cite button"),
  pre = $("#cite pre");
button.onclick = () =>
  navigator.clipboard.writeText(pre.textContent!).then(
    () => (button.textContent = "Copied"),
    () => getSelection()!.selectAllChildren(pre),
  );

const links = [...document.querySelectorAll<HTMLAnchorElement>("nav a")],
  spots = links.map((a) => $(a.hash));
addEventListener(
  "scroll",
  () => {
    const now =
      spots.filter((el) => el.getBoundingClientRect().top < innerHeight / 2)
        .length - 1;
    links.forEach((a, i) => (a.ariaCurrent = i === now ? "true" : null));
  },
  { passive: true },
);
