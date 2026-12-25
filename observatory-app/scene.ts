import * as T from "three";
import { balls, lampAt, lampColor, lampOn } from "./glass";
import {
  axisHeight,
  lean,
  modelScale,
  prop,
  shared,
  tabRest,
  tabTravel,
} from "./model";
import {
  blades,
  dt as tick_,
  linen as bed,
  pour,
  r,
  R,
  step as roll,
  type Body,
  part,
} from "./physics";
import { beyond, glow, ideas, seats, type Place, through } from "./science";
import { studio } from "./studio";

// Every idea is a glass ball on the level blades of the iris. What the iris lets
// through falls into a tray. physics.ts moves the balls, until all lie still.
// Coordinates are local to the base of the iris.
export type State = {
  view: number; // where the camera stands, see studio.ts
  balls: 0 | 1 | 150; // none, only the lead, or all of them
  round: number; // which tray is under the iris
  out: boolean; // that tray is drawn out to the front
  row: boolean; // all three trays stand side by side
  z: number[]; // evidence under the lamp
  real: boolean[];
  order: number[] | null; // brightest first, or lying as they fell
  kept: number; // how many of them the iris has let through
  open: number; // how far the ring is turned, 0 to 1
  max: number; // the furthest it can go
  stop: boolean; // the iris has set its own limit
  lamp: 0 | 1 | 2;
  sweep: boolean; // the first lamp follows the pointer
  auto: boolean; // or goes round by itself
  grip: boolean; // the ring can be turned
  day: boolean;
};
type Ball = Body & {
  id: number;
  at: "away" | "iris" | "tray";
  glow: number;
  real: number;
  flash: number;
  p: T.Vector3;
};
const out = 2.5,
  dusk = 0.085,
  trayTop = 0.1,
  park: Place = [0, 0.94],
  amber = new T.Color(1.5, 0.96, 0.46),
  cool = new T.Color(0.66, 0.92, 1.24);
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = T.MathUtils.clamp;
const bays: Place[] = [
  [-1.3, 5.2],
  [1.3, 5.2],
  [0, 8.6],
];

// Motion with weight: starts at rest, never overshoots.
class Spring {
  v = 0;
  constructor(public x: number) {}
  to(goal: number, rate: number, dt: number) {
    this.v += rate * (rate * (goal - this.x) - 2 * this.v) * dt;
    this.x += this.v * dt;
    if (Math.abs(goal - this.x) + Math.abs(this.v) > 1e-3) return true;
    this.x = goal;
    this.v = 0;
    return false;
  }
}
export function mount(
  host: HTMLElement,
  stage: HTMLElement,
  tags: HTMLElement,
  first: State,
  on: {
    sweep(x: number, y: number): void;
    open(to: number): void;
    hold(held: boolean): void;
    still(still: boolean): void;
    fail(): void;
  },
) {
  const s = studio(),
    canvas = s.renderer.domElement,
    { base, hoop, ring, tab, linen } = s.model.iris,
    { closeWall } = s.model,
    wallAt = closeWall.position.y;
  canvas.addEventListener("webglcontextlost", on.fail);
  host.append(canvas);

  const kit = new T.Group();
  base.add(kit);
  const dish = new T.LatheGeometry(
    [
      [0, 0],
      [1.08, 0],
      [1.125, 0.02],
      [1.136, 0.12],
      [1.125, 0.135],
      [1.085, 0.135],
      [1.072, 0.12],
      [1.062, 0.05],
      [0, 0.045],
    ].map(([a, b]) => new T.Vector2(a, b)),
    128,
  );
  const cloth = new T.CircleGeometry(1.064, 96).rotateX(-Math.PI / 2);
  const trays = [0, 1, 2].map((i) => {
    const g = new T.Group();
    kit.add(g);
    prop(g, "Tray", i ? dish.clone() : dish);
    const lining = prop(g, "Tray linen", i ? cloth.clone() : cloth, linen);
    lining.position.y = 0.05;
    lining.castShadow = false;
    return { g, x: new Spring((i - first.round) * 12), z: new Spring(0) };
  });
  const pin = prop(
    hoop,
    "Stop",
    new T.CapsuleGeometry(0.026, 0.09, 6, 20).rotateX(Math.PI / 2),
    0xe0b45c,
  );
  (pin.material as T.MeshStandardMaterial).emissive.set(0x4a3410);
  const circle = prop(
    hoop,
    "Limit",
    new T.TorusGeometry(1, 0.012, 10, 160),
    new T.MeshBasicMaterial({ color: 0xe4682a }),
  );
  circle.castShadow = false;
  const shade = new T.LatheGeometry(
    [
      [0.14, -0.11],
      [0.15, -0.11],
      [0.05, 0.07],
      [0.034, 0.12],
      [0, 0.12],
    ].map(([a, b]) => new T.Vector2(a, b)),
    48,
  );
  const pendants = [amber, cool].map((color, i) => {
    const g = new T.Group();
    kit.add(g);
    prop(g, "Lamp shade", i ? shade.clone() : shade);
    const cord = new T.CylinderGeometry(0.0035, 0.0035, 8, 8);
    prop(g, "Lamp cord", cord, 0x3a2d22).position.y = 4.1;
    const bulb = new T.Mesh(
      new T.SphereGeometry(0.07, 32, 24),
      new T.MeshBasicMaterial(),
    );
    bulb.position.y = -0.13;
    g.add(bulb);
    for (const o of g.children) o.castShadow = false;
    return { g, bulb, color, on: new Spring(0) };
  });

  const glass = balls(3 * ideas + 2),
    sample = 3 * ideas;
  kit.add(glass.mesh);
  const all: Ball[] = pour(ideas).map((b, id) => ({
    ...b,
    id,
    at: "away",
    glow: 0,
    real: 0,
    flash: 0,
    p: new T.Vector3(),
  }));
  const past: { ball: Body; tray: number; real: boolean }[] = [];

  let state = first,
    sent = 0,
    clock = 0,
    changed = -1,
    sorted = 0,
    around = 0,
    due = false,
    spare = 0,
    live = false,
    leaving = false,
    parted = false,
    spin = 0,
    pending = false,
    missed = 0,
    told: boolean | null = null,
    idle = 0,
    raf = 0,
    last = 0;
  const view = new Spring(1),
    open = new Spring(shared.iris.value),
    turned = new Spring(0.45),
    strain = new Spring(0),
    day = new Spring(shared.day.value),
    stop = new Spring(0),
    limit = new Spring(1),
    size = new Spring(1),
    lampX = new Spring(-0.75),
    lampY = new Spring(-0.3),
    lampH = new Spring(0.5),
    shown = new Spring(0),
    aim: Place = [-0.75, -0.3];
  let held: { angle: number; raw: number } | null = null;
  let push = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const p = new T.Vector3(),
    mixed = new T.Color(),
    m = new T.Matrix4(),
    plate = new T.Matrix4(),
    slots = new Map<number, number>();
  const level = () => ease(clamp(view.x - 1, 0, 1));
  const tall = () => host.clientHeight > host.clientWidth;

  function aimed(b: Ball) {
    const i = slots.get(b.id);
    if (i === undefined) b.goal = null;
    else {
      const [x, y] = beyond(
          seats[i],
          i,
          state.stop ? through(state.max) : ideas,
        ),
        [u, v] = [Math.cos(spin), Math.sin(spin)];
      b.goal = [R * (x * u - y * v), R * (x * v + y * u)];
    }
    live = true;
  }
  function drop(b: Ball, wait: number) {
    Object.assign(b, { at: "iris", h: 3.2, vh: -3, vx: b.x, vy: b.y, wait });
    aimed(b);
  }
  function enter(next: State) {
    const from = state;
    state = next;
    told = null;
    if (next.lamp !== from.lamp || next.day !== from.day) changed = clock;
    if (next.stop && !from.stop) due = true;
    if (!next.auto) around = 0;
    if (!next.row) parted = false;
    if (next.day && !from.day && next.round === 2) missed = 1.5;
    const order = next.order !== from.order,
      again = next.round > from.round;
    slots.clear();
    next.order?.forEach((id, i) => slots.set(id, i));
    if (again) {
      for (const b of all) {
        if (b.at !== "tray" || past.length >= 2 * ideas) continue;
        past.push({
          ball: { ...b, goal: null },
          tray: from.round,
          real: from.real[b.id],
        });
      }
    }
    if (next.balls < sent) leaving = true;
    else send();
    if (leaving) return;
    let n = 0;
    for (const b of all) {
      if (b.at === "tray" && (again || next.kept < from.kept))
        drop(b, 0.7 + 0.012 * n++);
      else if (b.at === "iris" && (order || again)) aimed(b);
    }
  }
  function send() {
    if (!sent && state.balls)
      Object.assign(all[0], { at: "iris", h: 3.2, wait: 0.7 });
    if (sent < 2 && state.balls > 1)
      // From here on the pour must run exactly as science.ts has seen it.
      pour(ideas).forEach((b, i) => Object.assign(all[i], b, { at: "iris" }));
    if (sent < state.balls) {
      sent = state.balls;
      spare = 0;
      live = true;
    }
  }

  function step(dt: number) {
    clock += dt;
    let busy = false,
      carrying = false;
    const go = (spring: Spring, to: number, rate: number) => {
      if (spring.to(to, rate, dt)) busy = true;
      return spring.x;
    };
    if (clock < 1.1) busy = true;
    go(view, state.view, 4.4);
    const flat = level();
    hoop.rotation.x = -lean - flat * (Math.PI / 2 - lean);
    plate.makeRotationX(hoop.rotation.x).setPosition(0, axisHeight, 0);

    go(turned, state.view < 2 ? 0.45 : state.open, held ? 34 : 5);
    const a = turned.x;
    shared.iris.value = go(
      open,
      a < 0.004 ? -0.03 : 0.976 * a + 0.075 * clamp((a - 0.985) / 0.015, 0, 1),
      held ? 60 : 14,
    );
    go(strain, push, 22);
    if (held) sorted = -9;
    const hint = clock - sorted - (state.stop ? 1.8 : 0.4),
      swing = (hint > 1.5 ? hint - 3.45 : hint) / 0.95,
      invite = state.grip && !state.open && hint < 4.4,
      stir =
        invite && !live && swing > 0 && swing < 1
          ? 0.13 * Math.sin(Math.PI * swing) ** 2
          : 0;
    if (invite) busy = true;
    ring.rotation.z = -(a * tabTravel + stir + 0.035 * strain.x);

    const wait = state.day && clock - changed < 0.2;
    if (wait) busy = true;
    shared.day.value = go(day, state.day && !wait ? 1 : dusk, 5);
    pendants.forEach((l, i) => go(l.on, +(state.lamp === i + 1), 8));
    lampOn.value = Math.min(1, pendants[0].on.x + pendants[1].on.x);
    if (state.auto && state.balls === 1) aim[0] = aim[1] = 0;
    else if (state.auto && around < 1 && !live) {
      busy = true;
      around = Math.min(1, around + dt / 5.5);
      const turn = around * 5 * 2 * Math.PI,
        d = 0.95 * Math.sqrt(around);
      aim[0] = d * Math.cos(turn);
      aim[1] = d * Math.sin(turn);
    }
    const roams = state.sweep || !state.lamp;
    go(lampX, roams ? aim[0] : park[0], state.sweep ? 26 : 5);
    go(lampY, roams ? aim[1] : park[1], state.sweep ? 26 : 5);
    go(lampH, state.balls === 1 ? 0.5 : roams ? 0.6 : 0.85, 5);
    if (state.sweep && !live && !leaving && pendants[0].on.x > 0.6)
      on.sweep(lampX.x, lampY.x);

    trays.forEach((t, i) => {
      const under = i === state.round && (!state.out || pending) && !state.row;
      const [bx, bz] = tall() ? bays[i] : [(i - 1) * 2.4, out];
      const x = state.row ? bx : (i - state.round) * 12;
      go(t.x, x, 5.5);
      go(
        t.z,
        state.view < 2.5
          ? 6
          : state.row
            ? bz
            : under && Math.abs(t.x.x) < 0.3
              ? 0
              : out,
        5.5,
      );
      if (t.x.v || t.z.v) carrying = true;
      t.g.position.set(
        t.x.x,
        0.07 * (1 - T.MathUtils.smoothstep(t.z.x, 1.4, 2)),
        t.z.x,
      );
    });
    if (state.row && !parted && !carrying) {
      const caught = [
        ...past,
        ...all
          .filter((b) => b.at === "tray")
          .map((ball) => ({ ball, tray: 2, real: state.real[ball.id] })),
      ];
      for (const i of [0, 1, 2]) {
        const [good, bad] = [true, false].map((real) =>
          caught
            .filter((c) => c.tray === i && c.real === real)
            .map((c) => c.ball),
        );
        part(good, bad);
      }
      parted = live = true;
    }
    const tray = trays[state.round];

    if (due) {
      busy = true;
      if (!live && clock - sorted > 0.1) due = false;
    }
    const was = limit.x,
      set_ = state.stop && !due;
    if (set_) go(limit, state.max, 4.2);
    else [limit.x, limit.v] = [1, 0];
    go(stop, +(set_ && limit.x - state.max < 0.03), 16);
    if (missed > 0) {
      busy = true;
      missed -= dt;
      if (missed <= 0)
        for (const b of all)
          if (b.at === "iris" && state.real[b.id]) {
            b.vh = 2.4;
            live = true;
          }
    }

    const carry = leaving
      ? 0
      : (state.order || state.round ? -0.3 * a : 0) - spin;
    if (carry) {
      spin += carry;
      const [u, v] = [Math.cos(carry), Math.sin(carry)];
      for (const b of all) {
        if (b.at !== "iris" || b.h > r) continue;
        [b.x, b.y] = [b.x * u - b.y * v, b.x * v + b.y * u];
        if (b.goal)
          b.goal = [
            b.goal[0] * u - b.goal[1] * v,
            b.goal[0] * v + b.goal[1] * u,
          ];
      }
    }
    if (leaving && !go(size, 0, 14)) {
      leaving = false;
      past.length = sent = spin = 0;
      size.x = 1;
      aim[0] = -0.75;
      aim[1] = -0.3;
      pour(ideas).forEach((b, i) =>
        Object.assign(all[i], b, { at: "away", glow: 0, real: 0, wait: 0 }),
      );
      send();
    }

    pending = false;
    for (const b of all) {
      if (b.at === "away") continue;
      const toward = (a: number, goal: number, rate: number) => {
        if (Math.abs(goal - a) < 2e-3) return goal;
        busy = true;
        return a + (goal - a) * (1 - Math.exp(-rate * dt));
      };
      b.glow = toward(b.glow, state.lamp ? glow(state.z[b.id]) : 0, 14);
      const dyed = +(state.real[b.id] && state.day);
      if (!dyed || clock - changed > 0.45 + 0.35 * (1 + b.x))
        b.real = toward(b.real, dyed, 7);
      else busy = true;
      b.flash = toward(b.flash, 0, 7);
      const d = Math.hypot(b.x, b.y) / R;
      if (set_ && b.at === "iris" && d <= was && d > limit.x) b.flash = 1;

      const i = slots.get(b.id) ?? ideas;
      if (b.at === "iris" && i < state.kept) {
        pending = busy = true;
        if (
          b.wait <= 0 &&
          b.h < r &&
          d * R < open.x + 0.004 &&
          tray.z.x < 0.02 &&
          Math.abs(tray.x.x) < 0.02
        ) {
          b.at = "tray";
          b.goal = null;
          b.h = axisHeight - 0.02 - trayTop;
          b.vx = -0.55 * b.x - 0.5 * b.y;
          b.vy = -0.55 * b.y + 0.5 * b.x;
          b.vh = 0;
          live = true;
        }
      }
    }
    if (live) {
      busy = true;
      const up = all.filter((b) => b.at === "iris"),
        down = [
          all.filter((b) => b.at === "tray"),
          ...[0, 1].map((i) =>
            past.filter((b) => b.tray === i).map((b) => b.ball),
          ),
        ];
      for (spare += dt; live && spare >= tick_; spare -= tick_) {
        const on = roll(up, ...blades),
          under = down.map((d) => roll(d, ...bed));
        live = on || under.includes(true);
      }
      if (!live) sorted = clock;
    }
    const calm =
      !live && !pending && !carrying && Math.abs(view.x - state.view) < 0.04;
    if (calm !== told) {
      told = calm;
      on.still(calm);
    }
    go(shown, +(state.out && !state.row), 6);
    idle = busy ? 0 : idle + dt;
  }

  const paint = tab.material as T.MeshStandardMaterial;
  function draw() {
    s.fit(host, stage.getBoundingClientRect());
    s.pose(view.x, tall());
    paint.emissive.copy(paint.color).multiplyScalar(0.7 * (1 - day.x));
    const flat = level();
    closeWall.position.y = wallAt + 4.5 * flat * flat;
    closeWall.visible = flat < 0.999;
    kit.visible = view.x > 1.001;

    lampColor.value.setRGB(0, 0, 0);
    pendants.forEach((l, i) => {
      const x = i ? park[0] : lampX.x,
        y = i ? park[1] : lampY.x;
      l.g.position.set(
        x * R,
        axisHeight + 0.2 + (i ? 0.85 : lampH.x) + 3 * (1 - l.on.x),
        -y * R,
      );
      l.g.rotation.set(
        clamp(-0.05 * lampY.v, -0.3, 0.3) * +!i,
        0,
        clamp(-0.05 * lampX.v, -0.3, 0.3) * +!i,
      );
      l.bulb.material.color.copy(l.color).multiplyScalar(0.9 * l.on.x);
      lampColor.value.add(mixed.copy(l.color).multiplyScalar(l.on.x));
    });
    const lit = pendants[1].on.x > pendants[0].on.x ? 1 : 0,
      lead = pendants[lit];
    lead.bulb.updateWorldMatrix(true, false);
    lead.bulb.getWorldPosition(lampAt.value);
    s.lamp.position.copy(lampAt.value);
    s.lamp.color.copy(lampColor.value);
    const parked = lit ? 1 : clamp((lampH.x - 0.6) / 0.25, 0, 1);
    s.lamp.intensity = (0.62 + 0.1 * parked) * lampOn.value;
    s.lamp.angle = 0.78 + 0.22 * parked;
    p.set(
      (lit ? 0 : lampX.x * (1 - parked)) * R,
      axisHeight,
      -(lit ? 0.1 : lampY.x * (1 - parked) + 0.1 * parked) * R,
    );
    base.localToWorld(s.lamp.target.position.copy(p));
    s.lamp.target.updateMatrixWorld();

    const at = tabRest - state.max * tabTravel - 0.125;
    pin.visible = stop.x > 0.01;
    pin.position.set(
      1.176 * Math.cos(at),
      1.176 * Math.sin(at),
      0.02 + 0.08 * stop.x,
    );

    circle.visible = limit.x < 0.999 && limit.x > 0.01;
    circle.scale.setScalar(0.976 * limit.x + 0.86 * r);
    circle.scale.z = 1;
    circle.position.z = 1.3 * r;

    const near = Math.max(0, 1 - Math.abs(view.x - 2));
    const put = (i: number, size: number, at: T.Vector3) =>
      glass.mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(at));
    const under = trays[state.round].g.position;
    for (const b of all) {
      const own =
        size.x *
        (b.at === "away" || b.wait > 0 ? 0 : r * (b.id ? 1 : 1 + 1.2 * near));
      if (b.at === "tray")
        b.p.set(under.x + b.x, under.y + 0.05 + r + b.h, under.z - b.y);
      else {
        b.p.set(b.x, b.y, 0).applyMatrix4(plate);
        b.p.y += own + b.h;
      }
      put(b.id, own, b.p);
      glass.look.setXY(b.id, Math.min(1, b.glow + 0.35 * b.flash), b.real);
    }
    for (let i = 0; i < 2 * ideas; i++) {
      const b = past[i];
      if (b) {
        const at = trays[b.tray].g.position;
        p.set(at.x + b.ball.x, at.y + 0.05 + r + b.ball.h, at.z - b.ball.y);
      }
      put(ideas + i, b ? r * size.x : 0, p);
      glass.look.setXY(ideas + i, 0, +!!b?.real);
    }
    for (const i of [0, 1]) {
      p.set(i ? 0.42 : -0.42, 1.5 * r, out + 1.42);
      put(sample + i, 1.5 * r * shown.x, p);
      glass.look.setXY(sample + i, 0, 1 - i);
    }
    glass.mesh.instanceMatrix.needsUpdate = glass.look.needsUpdate = true;
    s.render();

    const box = canvas.getBoundingClientRect(),
      aside = [0, 0];
    [...tags.children].forEach((tag, i) => {
      if (i < 3) {
        p.copy(trays[i].g.position);
        p.z += 1.24;
      } else if (i < 5) p.set(i > 3 ? 0.42 : -0.42, 0, out + 1.56);
      else {
        const a = tabRest + ring.rotation.z;
        p.set(1.2 * Math.cos(a), 1.2 * Math.sin(a), 0).applyMatrix4(plate);
        const side = clamp(2 * Math.cos(a) + 1, -1, 1);
        aside[0] = 76 * side;
        aside[1] = 44 * Math.sqrt(1 - side * side);
        const [x] = screen(base.localToWorld(p.clone()));
        const over = x - box.left + aside[0] + 54 - box.width;
        if (over > 0) {
          aside[0] -= over;
          aside[1] = 44;
        }
      }
      const [x, y] = screen(base.localToWorld(p));
      (tag as HTMLElement).style.translate =
        x +
        (i > 4 ? aside[0] : 0) -
        box.left +
        "px " +
        (y + (i > 4 ? aside[1] : 0) - box.top) +
        "px";
    });
  }
  function tick(now: number) {
    s.pace(now - last);
    // Small steps keep motion exact, and slow frames keep the same pace.
    const dt = Math.min(0.12, (now - last) / 1000 || 0.016),
      steps = Math.ceil(dt / 0.009);
    last = now;
    for (let i = 0; i < steps; i++) step(dt / steps);
    draw();
    if (idle < 0.1) raf = requestAnimationFrame(tick);
  }
  function wake() {
    cancelAnimationFrame(raf);
    if (motion.matches) {
      idle = 0;
      for (let i = 0; i < 3000 && idle < 0.1; i++) step(1 / 100);
      draw();
      return;
    }
    if (idle >= 0.1 || !last) last = performance.now();
    idle = 0;
    raf = requestAnimationFrame(tick);
  }

  const screen = (at: T.Vector3) => {
    const box = canvas.getBoundingClientRect();
    at.project(s.camera);
    return [
      box.left + ((at.x + 1) / 2) * box.width,
      box.top + ((1 - at.y) / 2) * box.height,
    ];
  };
  const observer = new ResizeObserver(() => {
    draw(); // at once, for a resized canvas is blank
    wake();
  });
  observer.observe(host);
  enter(first);
  step(0);
  draw();
  wake();

  const caster = new T.Raycaster(),
    flat = new T.Matrix4(),
    mouse = new T.Vector2();
  function touch(e: PointerEvent): Place {
    const box = canvas.getBoundingClientRect();
    mouse.set(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      1 - ((e.clientY - box.top) / box.height) * 2,
    );
    caster.setFromCamera(mouse, s.camera);
    const ray = caster.ray.applyMatrix4(
      flat.multiplyMatrices(base.matrixWorld, plate).invert(),
    );
    ray.at((0.08 - ray.origin.z) / ray.direction.z, p);
    return [p.x / R, p.y / R];
  }
  const far = (at: Place) => Math.hypot(at[0], at[1]);
  function onRing(e: PointerEvent) {
    if (!state.grip) return false;
    const [x, y] = screen(tab.getWorldPosition(p)),
      d = far(touch(e));
    return (
      Math.hypot(e.clientX - x, e.clientY - y) < 34 || (d > 0.98 && d < 1.3)
    );
  }
  let leading = false;
  canvas.style.touchAction = "none";
  function lead(e: PointerEvent) {
    const at = touch(e);
    if (far(at) > 1.02) return false;
    [aim[0], aim[1]] = at;
    wake();
    return true;
  }
  const release = () => {
    if (held) {
      held = null;
      push = 0;
      on.hold(false);
      wake();
    }
    leading = false;
    canvas.style.cursor = "";
  };
  canvas.onpointerdown = (e) => {
    if (state.sweep && !state.auto) leading = lead(e);
    else if (onRing(e)) {
      const [x, y] = touch(e);
      held = { angle: Math.atan2(y, x), raw: state.open };
      on.hold(true);
      canvas.style.cursor = "grabbing";
    } else return;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (held) {
      const [x, y] = touch(e),
        next = Math.atan2(y, x);
      let d = held.angle - next;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      held.angle = next;
      held.raw = clamp(held.raw + d / tabTravel, state.open, state.max + 0.12);
      const { max } = state;
      push = state.stop ? clamp((held.raw - max) * 8, 0, 1) : 0;
      on.open(Math.min(max, held.raw));
      wake();
      return;
    }
    if (state.sweep && !state.auto && (leading || e.pointerType === "mouse"))
      lead(e);
    canvas.style.cursor = onRing(e) ? "grab" : "";
  };
  canvas.onpointerup = canvas.onpointercancel = release;

  return {
    set(next: State) {
      enter(next);
      wake();
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", on.fail);
      canvas.onpointerdown = canvas.onpointermove = null;
      canvas.onpointerup = canvas.onpointercancel = null;
      canvas.style.cursor = canvas.style.touchAction = "";
      base.remove(kit);
      hoop.remove(pin, circle);
      for (const root of [kit, pin, circle])
        root.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          o.geometry.dispose();
          if (o.material !== linen) o.material.dispose();
        });
      hoop.rotation.x = -lean;
      paint.emissive.setScalar(0);
      ring.rotation.z = -0.45 * tabTravel;
      closeWall.position.y = wallAt;
      closeWall.visible = true;
      shared.day.value = 1;
      shared.iris.value = 0.976 * 0.45;
      s.lamp.intensity = 0;
      canvas.remove();
    },
  };
}
