// One round of Figure 1, in seconds and scene units. Both panels run on the same clock.
export const round = 6;
export const floor = 0.14;
export const brick = { w: 1.12, h: 0.44, d: 0.86 };
export const agentWidth = 1.52;
export const at = {
  data: -6.1,
  agent: -3.94,
  stack: -2.02,
  gate: 1.55,
  rack: 5.3,
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const part = (t: number, from: number, to: number) => {
  const u = clamp((t - from) / (to - from));
  return u * u * (3 - 2 * u);
};
const row = (r: number) => floor + (r + 0.5) * brick.h;
const push = at.gate - at.stack,
  over = 2.15;

// The agent pushes its candidates to the rack, or stays while they go to the audit.
export const agentX = (audited: boolean, t: number) =>
  at.agent + (audited ? 0 : push * (part(t, 1, 1.7) - part(t, 5.4, 6)));

// Candidate k, counted from the top of the stack. The first three are true.
export function claim(audited: boolean, k: number, t: number) {
  const level = 2 - Math.floor(k / 2),
    x0 = at.stack + (k % 2 ? -0.58 : 0.58) + push * part(t, 1, 1.7),
    start = 0.1 + level * 0.2,
    fall = part(t, start + 0.04, start + 0.34),
    leave = (audited ? 2.1 : 1.8) + k * 0.24,
    u = part(t, leave, leave + 0.7),
    slot = at.rack + ((k % 3) - 1) * 1.17,
    end = row(k < 3 ? 0 : 1),
    y0 = row(level),
    stays = audited && k > 2,
    size = part(t, start, start + 0.12) * (1 - part(t, 5.3, 5.44));
  if (stays || !u)
    return { x: x0, y: y0 + (1 - fall) * 0.6, size, done: false };
  // Straight up, across above everything, then straight down.
  const legs = [over - y0, slot - x0, over - end];
  let d = u * (legs[0] + legs[1] + legs[2]);
  const up = Math.min(d, legs[0]),
    across = Math.min((d -= up), legs[1]),
    down = d - across;
  return { x: x0 + across, y: y0 + up - down, size, done: u === 1 };
}
