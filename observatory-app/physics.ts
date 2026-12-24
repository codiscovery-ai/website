// Glass balls that fall, bounce, knock each other aside, roll and come to rest on
// a round plate. A ball with a goal also rolls toward it, as if the plate were
// slightly dished. The step is fixed and uses only + - * / and square roots, so
// the same pour ends the same way in every browser.
export type Body = {
  x: number;
  y: number;
  h: number;
  vx: number;
  vy: number;
  vh: number;
  wait: number;
  goal: readonly [number, number] | null;
};
export const r = 0.052,
  dt = 1 / 240;
export const R = 1.062,
  blades = [R - r - 0.012, 1.2] as const,
  linen = [R - r - 0.02, 3] as const;
const gravity = 30,
  span = 2 * r;

export function pour(count: number): Body[] {
  let seed = 4242;
  const u = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => {
    let x = 0,
      y = 0;
    if (i)
      do {
        x = 2 * u() - 1;
        y = 2 * u() - 1;
      } while (x * x + y * y > 1);
    const wait = i && 0.3 + 0.011 * i,
      fall = i ? { h: 3.2, vh: -3 } : { h: 0, vh: 0 };
    return { x: 0.7 * x, y: 0.7 * y, vx: x, vy: y, ...fall, wait, goal: null };
  });
}

export function step(all: Body[], wall: number, drag: number) {
  let moving = false;
  for (const b of all) {
    if (b.wait > 0) {
      b.wait -= dt;
      moving = true;
      continue;
    }
    b.vh -= gravity * dt;
    if (b.goal && b.h < r) {
      b.vx += (70 * (b.goal[0] - b.x) - 9 * b.vx) * dt;
      b.vy += (70 * (b.goal[1] - b.y) - 9 * b.vy) * dt;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.h += b.vh * dt;
    if (b.h <= 0) {
      b.h = 0;
      b.vh = b.vh < -0.6 ? Math.min(2.6, -0.34 * b.vh) : 0;
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (v && !b.goal) {
        const slow = Math.max(0, 1 - drag * dt - (0.25 * dt) / v);
        b.vx *= slow;
        b.vy *= slow;
      }
    }
    const d = Math.sqrt(b.x * b.x + b.y * b.y);
    if (d > wall) {
      const nx = b.x / d,
        ny = b.y / d,
        v = b.vx * nx + b.vy * ny;
      b.x = nx * wall;
      b.y = ny * wall;
      if (v > 0) {
        b.vx -= 1.5 * v * nx;
        b.vy -= 1.5 * v * ny;
      }
    }
  }
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < all.length; i++)
      for (let j = 0; j < i; j++) knock(all[i], all[j]);
  for (const b of all) {
    const v = b.vx * b.vx + b.vy * b.vy;
    if (b.goal) {
      const x = b.goal[0] - b.x,
        y = b.goal[1] - b.y;
      if (x * x + y * y < 9e-6 && v < 4e-4 && !b.h) {
        [b.x, b.y] = b.goal;
        b.vx = b.vy = 0;
        continue;
      }
    } else if (v < 1e-5 && !b.h && !b.vh) {
      b.vx = b.vy = 0;
      continue;
    }
    moving = true;
  }
  return moving;
}
function knock(a: Body, b: Body) {
  if (a.wait > 0 || b.wait > 0) return;
  let x = a.x - b.x;
  if (x > span || x < -span) return;
  let y = a.y - b.y;
  if (y > span || y < -span) return;
  let h = a.h - b.h;
  const d = Math.sqrt(x * x + y * y + h * h);
  if (d >= span || !d) return;
  x /= d;
  y /= d;
  h /= d;
  const push = (span - d) / 2;
  a.x += x * push;
  a.y += y * push;
  a.h = Math.max(0, a.h + h * push);
  b.x -= x * push;
  b.y -= y * push;
  b.h = Math.max(0, b.h - h * push);
  const v = (a.vx - b.vx) * x + (a.vy - b.vy) * y + (a.vh - b.vh) * h;
  if (v >= 0) return;
  const j = (v * (v < -0.15 ? 1.6 : 1)) / 2;
  a.vx -= j * x;
  a.vy -= j * y;
  a.vh -= j * h;
  b.vx += j * x;
  b.vy += j * y;
  b.vh += j * h;
  // Two that roll to their seats pass each other on the same side. Head on, they
  // would hold each other fast.
  if (!a.goal || !b.goal) return;
  a.vx += 0.5 * v * y;
  a.vy -= 0.5 * v * x;
  b.vx -= 0.5 * v * y;
  b.vy += 0.5 * v * x;
}

export function part(left: Body[], right: Body[]) {
  const gap = 0.135;
  let free: [number, number][] = [];
  for (let j = -9; j <= 9; j++)
    for (let i = -9; i <= 9; i++) {
      const x = (i + (j % 2) / 2) * gap,
        y = j * 0.866 * gap;
      if (Math.hypot(x, y) < linen[0]) free.push([x, y]);
    }
  [left, right].forEach((group, side) => {
    const middle = (side ? 4 : -4) * gap,
      far = ([x, y]: [number, number]) => Math.hypot(x - middle, y),
      mine = free.sort((a, b) => far(a) - far(b)).slice(0, group.length);
    free = free.filter(([x, y]) =>
      mine.every(([a, b]) => Math.hypot(a - x, b - y) > 1.5 * gap),
    );
    mine.sort((a, b) => a[1] - b[1]);
    [...group]
      .sort((a, b) => a.y - b.y)
      .forEach((ball, i) => (ball.goal = mine[i]));
  });
}
