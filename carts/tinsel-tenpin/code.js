// Distances are lane units, with the foul line at zero and the pin deck down-lane.
export const HZ = 120,
  HEAD = 540,
  EDGE = 52,
  FULL = 1023;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const RIVALS = [
  {
    name: 'Pip Peppermint',
    art: 'pip',
    title: 'Ribbon rookie',
    style: 'Straight shots and the occasional wild one.',
    error: 40,
    hook: 0,
    color: '#d64737',
  },
  {
    name: 'Clove Cinnamon',
    art: 'clove',
    title: 'Workshop champion',
    style: 'A left hook and a sharp eye for spares.',
    error: 18,
    hook: -1,
    color: '#3ba49e',
  },
  {
    name: 'Nicholas Frost',
    art: 'nicholas',
    title: 'Keeper of the Cup',
    style: 'A heavy gold ball, aimed at the pocket.',
    error: 7,
    hook: 1,
    color: '#cc9347',
  },
];
export const PINS = [];
for (let row = 0; row < 4; row++)
  for (let col = 0; col <= row; col++) PINS.push({ x: (col - row / 2) * 20, z: HEAD + row * 17.32 });
export function count(mask) {
  let n = 0;
  for (let i = 0; i < 10; i++) if (mask & (1 << i)) n++;
  return n;
}
export function completeFrame(frame, last) {
  if (!frame?.length) return false;
  if (!last) return frame[0] === 10 || frame.length >= 2;
  return frame.length >= 3 || (frame.length === 2 && frame[0] + frame[1] < 10);
}
export function frameIndex(frames, limit) {
  for (let i = 0; i < limit; i++) if (!completeFrame(frames[i], i === limit - 1)) return i;
  return limit;
}
export function scores(frames, limit = 10) {
  const flat = frames.flat();
  let pos = 0,
    total = 0;
  return Array.from({ length: limit }, (_, i) => {
    const f = frames[i] ?? [],
      last = i === limit - 1;
    if (!completeFrame(f, last)) return null;
    const start = pos;
    pos += f.length;
    if (!last && (f[0] === 10 || f[0] + f[1] === 10)) {
      if (flat.length < start + 3) return null;
      total += flat.slice(start, start + 3).reduce((a, b) => a + b, 0);
    } else total += f.reduce((a, b) => a + b, 0);
    return total;
  });
}
export function marks(frame, last) {
  return frame.map((n, i) => {
    const fresh =
      i === 0 ||
      (last && ((i === 1 && frame[0] === 10) || (i === 2 && (frame[0] !== 10 || frame[1] === 10))));
    if (n === 10 && fresh) return 'X';
    if (i && !fresh && frame[i - 1] + n === 10) return '/';
    return n === 0 ? '–' : String(n);
  });
}
export function createGame(rival = -1, seed = 1) {
  return {
    rival,
    limit: rival < 0 ? 10 : 3,
    turn: 0,
    seed: seed >>> 0,
    frames: [[], []],
    racks: [FULL, FULL],
    done: false,
  };
}
export function recordRoll(g, remaining) {
  if (g.done) return null;
  const who = g.turn,
    fs = g.frames[who],
    i = frameIndex(fs, g.limit),
    last = i === g.limit - 1;
  const mask = g.racks[who];
  remaining &= mask;
  const pins = count(mask) - count(remaining),
    f = fs[i] ?? (fs[i] = []);
  f.push(pins);
  const mark = marks(f, last).at(-1),
    end = completeFrame(f, last);
  g.racks[who] = end || remaining === 0 ? FULL : remaining;
  if (end) {
    if (last && (g.rival < 0 || who === 1)) g.done = true;
    else if (g.rival >= 0) g.turn = 1 - who;
  }
  return { who, frame: i, pins, mark, remaining, end };
}
function random(g) {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
export function rivalShot(g) {
  const r = RIVALS[g.rival],
    mask = g.racks[1],
    active = PINS.filter((_, i) => mask & (1 << i));
  const target = mask === FULL ? (r.hook < 0 ? -6 : 6) : active[0].x;
  const error = (random(g) * 2 - 1) * r.error;
  return { aim: clamp(target + error, -64, 64), hook: r.hook, power: 0.52 + random(g) * 0.44 };
}
export function pathX(shot, z) {
  const u = z / HEAD;
  return shot.aim * (0.22 + 0.78 * u) + shot.hook * 90 * u * (u - 1);
}
export function createRoll(mask, input) {
  const shot = {
    aim: clamp(input.aim, -65, 65),
    hook: clamp(input.hook, -1, 1),
    power: clamp(input.power, 0.18, 1),
  };
  const speed = 255 + 145 * shot.power;
  return {
    shot,
    tick: 0,
    mask,
    remaining: mask,
    done: false,
    gutter: false,
    free: false,
    speed,
    hits: [],
    ball: { x: pathX(shot, 0), z: 0, vx: 0, vz: speed, r: 8.4, m: 5.4 },
    pins: PINS.map((p, i) => ({
      ...p,
      i,
      enabled: !!(mask & (1 << i)),
      down: false,
      fall: 0,
      rot: 0,
      spin: 0,
      vx: 0,
      vz: 0,
      r: 5.0,
      m: 1,
    })),
  };
}
function topple(f, p, side) {
  if (p.i === undefined || p.down) return;
  p.down = true;
  p.spin = side >= 0 ? 1 : -1;
  f.remaining &= ~(1 << p.i);
  f.hits.push(p.i);
}
function collide(f, a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    dist = Math.hypot(dx, dz),
    sum = a.r + b.r;
  if (dist >= sum || dist === 0) return;
  const nx = dx / dist,
    nz = dz / dist,
    inv = 1 / a.m + 1 / b.m;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return;
  const impulse = (closing * 1.56) / inv;
  a.vx -= (impulse * nx) / a.m;
  a.vz -= (impulse * nz) / a.m;
  b.vx += (impulse * nx) / b.m;
  b.vz += (impulse * nz) / b.m;
  const sep = ((sum - dist) / inv) * 0.84;
  a.x -= (sep * nx) / a.m;
  a.z -= (sep * nz) / a.m;
  b.x += (sep * nx) / b.m;
  b.z += (sep * nz) / b.m;
  if (impulse > 12) {
    topple(f, a, -nx);
    topple(f, b, nx);
    if (a.i === undefined) f.free = true;
  }
}
export function stepRoll(f) {
  if (f.done) return;
  f.tick++;
  f.hits = [];
  const b = f.ball,
    dt = 1 / HZ;
  if (f.free) {
    b.x += b.vx * dt;
    b.z += b.vz * dt;
  } else {
    b.z += f.speed * dt;
    const next = pathX(f.shot, b.z);
    b.vx = (next - b.x) * HZ;
    b.x = next;
    if (!f.gutter && b.z < HEAD + 2 && Math.abs(b.x) > EDGE + 1) {
      f.gutter = true;
      f.gutterSide = Math.sign(b.x);
    }
    if (f.gutter) b.x = f.gutterSide * (EDGE + 5);
  }
  for (const p of f.pins) {
    if (!p.enabled) continue;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.vx *= 0.987;
    p.vz *= 0.987;
    if (p.down) {
      p.r = Math.min(6.4, p.r + 0.36);
      p.fall = Math.min(1, p.fall + 0.068);
      p.rot += p.spin * Math.min(0.07, Math.hypot(p.vx, p.vz) * 0.00032);
    }
  }
  if (!f.gutter) for (const p of f.pins) if (p.enabled) collide(f, b, p);
  for (let i = 0; i < 10; i++) {
    const p = f.pins[i];
    if (!p.enabled) continue;
    for (let j = i + 1; j < 10; j++) {
      const q = f.pins[j];
      if (q.enabled) collide(f, p, q);
    }
  }
  if (f.tick >= Math.ceil((HEAD / f.speed + 1.15) * HZ)) f.done = true;
}
export function resolve(mask, shot) {
  const f = createRoll(mask, shot);
  while (!f.done) stepRoll(f);
  return f.remaining;
}
