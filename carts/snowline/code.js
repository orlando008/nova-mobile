// Distances are meters, time is measured in 60 Hz ticks. Positive x is rider's right.
export const HZ = 60;
export const COURSES = [
  {
    name: 'Pine Basin',
    light: 'Morning',
    grade: 'Easy',
    length: 720,
    limit: 21,
    spacing: 51,
    width: 3.5,
    seed: 235,
    gold: 35,
    silver: 39,
  },
  {
    name: 'Ember Pass',
    light: 'Sunset',
    grade: 'Sport',
    length: 960,
    limit: 24,
    spacing: 46,
    width: 3.1,
    seed: 889,
    gold: 41,
    silver: 46,
  },
  {
    name: 'Polar Ridge',
    light: 'Aurora',
    grade: 'Expert',
    length: 1240,
    limit: 27,
    spacing: 42,
    width: 2.75,
    seed: 614,
    gold: 47,
    silver: 53,
  },
];
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const center = (d, id) => (3.5 + id) * Math.sin(d / 62 + id) + 2.6 * Math.sin(d / 35 + id * 2);
export const edge = 10;
export const spinTicks = 32;
export const ghostInterval = 6;

export function courseObjects(id) {
  const course = COURSES[id],
    objects = [];
  let seed = course.seed;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  let previous = 0;
  for (let i = 0, d = 60; d < course.length - 28; i++, d += course.spacing) {
    const x = i === 0 ? 0 : Math.round(Math.sin(i * 1.53 + id * 0.4) * (4 + id * 0.75));
    const ramp = i % 4 === 2;
    objects.push({ d, x, kind: 'gate', index: i, ramp });
    if (ramp) objects.push({ d: d + 3, x, kind: 'ramp' });
    // Keep the corridor connecting consecutive gates clear.
    if (i > 0 && i % 4 !== 3) {
      const mid = (previous + x) / 2;
      const side = mid > 0 ? -1 : 1;
      objects.push({
        d: d - course.spacing * 0.48,
        x: clamp(mid + side * (4.3 + random() * 1.3), -8, 8),
        kind: i % 3 ? 'rock' : 'pine',
      });
      if (id > 0 && (id === 2 || i % 2 === 0))
        objects.push({ d: d - course.spacing * 0.58, x: clamp(mid - side * 5.1, -8.8, 8.8), kind: 'rock' });
    }
    previous = x;
  }
  for (let d = 3; d < course.length + 130; d += 5 + random() * 5) {
    for (const sign of [-1, 1]) {
      const x = sign * (11.5 + random() * 6);
      objects.push({ d: d + random() * 4, x, kind: 'fir', size: 0.7 + random() * 0.77 });
      if (random() < 0.69)
        objects.push({
          d: d + random() * 5,
          x: sign * (18 + random() * 14),
          kind: 'fir',
          size: 1.35 + random(),
        });
    }
  }
  objects.push({ d: course.length, x: 0, kind: 'finish' });
  return objects.sort((a, b) => a.d - b.d);
}
export function start(id) {
  const objects = courseObjects(id);
  return {
    id,
    objects,
    total: objects.filter((o) => o.kind === 'gate').length,
    next: 0,
    tick: 0,
    d: 0,
    x: 0,
    vx: 0,
    speed: 9,
    done: false,
    gates: 0,
    missed: 0,
    streak: 0,
    bestStreak: 0,
    crashes: 0,
    spins: 0,
    air: 0,
    duration: 0,
    spin: 0,
    pending: 0,
    stun: 0,
    track: [[0, 0, 0]],
    flash: null,
  };
}
export function height(g) {
  return g.air ? Math.sin((Math.PI * g.air) / g.duration) * (g.duration > 60 ? 3.9 : 2.1) : 0;
}
function flash(g, text, kind) {
  // A gate can follow a landing by only a few frames. Keep the time bonus readable.
  if (kind === 'gate' && g.flash?.kind === 'trick' && g.tick - g.flash.at < 42) return;
  g.flash = { text, kind, at: g.tick };
}
function launch(g, ticks) {
  g.duration = ticks;
  g.air = ticks;
  g.spin = 0;
  g.pending = 0;
}
function tumble(g) {
  g.stun = 43;
  g.crashes++;
  g.speed = Math.max(5, g.speed * 0.36);
  g.streak = 0;
  g.spin = 0;
  g.air = 0;
  g.pending = 0;
  g.vx *= 0.2;
  flash(g, 'Wipeout', 'hit');
}
export const adjusted = (g) => Math.max(0, g.tick / HZ + g.missed * 1.5 - g.spins * 0.55);
export function medal(id, time) {
  const c = COURSES[id];
  return time <= c.gold ? 'Gold' : time <= c.silver ? 'Silver' : 'Bronze';
}
export function step(g, steer = 0, jump = false) {
  if (g.done) return;
  const c = COURSES[g.id];
  g.tick++;
  if (g.stun) g.stun--;
  if (jump && !g.stun) {
    if (!g.air) launch(g, 54);
    else if (!g.spin && g.pending < 2) g.spin = spinTicks;
  }
  if (g.air) {
    if (g.spin && --g.spin === 0) g.pending++;
    if (--g.air === 0) {
      if (g.spin) tumble(g);
      else if (g.pending) {
        g.spins += g.pending;
        flash(g, g.pending === 2 ? '720°   −1.10 s' : '360°   −0.55 s', 'trick');
        g.pending = 0;
      }
    }
  }
  const input = g.stun ? 0 : clamp(steer, -1, 1);
  g.vx += (input * 12.5 - g.vx) * (g.air ? 0.06 : 0.145);
  g.x = clamp(g.x + g.vx / HZ, -edge, edge);
  if (Math.abs(g.x) >= edge) g.vx = 0;
  const target = Math.abs(g.x) > 9 ? c.limit * 0.56 : c.limit;
  if (!g.stun) g.speed += (target - g.speed) * 0.029;
  g.d = Math.min(c.length, g.d + g.speed / HZ);
  while (g.next < g.objects.length && g.objects[g.next].d <= g.d) {
    const o = g.objects[g.next++],
      delta = Math.abs(o.x - g.x);
    if (o.kind === 'gate') {
      if (delta <= c.width) {
        g.gates++;
        g.streak++;
        g.bestStreak = Math.max(g.streak, g.bestStreak);
        if (!g.stun) flash(g, g.streak > 1 ? g.streak + ' gates in a row' : 'Clean gate', 'gate');
      } else {
        g.streak = 0;
        g.missed++;
        if (!g.stun) flash(g, 'Missed   +1.50 s', 'miss');
      }
    } else if (o.kind === 'ramp' && delta < 2.75 && !g.stun && !g.air) {
      launch(g, 96);
      flash(g, 'Big air', 'air');
    } else if (
      (o.kind === 'rock' || o.kind === 'pine') &&
      !g.stun &&
      delta < (o.kind === 'rock' ? 1.3 : 1.05) &&
      height(g) < (o.kind === 'rock' ? 0.92 : 5)
    ) {
      tumble(g);
    }
  }
  g.done = g.d >= c.length;
  if (g.done || g.tick % ghostInterval === 0)
    g.track.push([Math.round(g.d * 10), Math.round(g.x * 100), Math.round(height(g) * 100)]);
}
export function ghostAt(track, tick) {
  const i = Math.floor(tick / ghostInterval);
  if (!track || i + 1 >= track.length) return null;
  const p = track[i],
    q = track[i + 1],
    u = (tick % ghostInterval) / ghostInterval;
  const mix = (j) => p[j] + (q[j] - p[j]) * u;
  return { d: mix(0) / 10, x: mix(1) / 100, h: mix(2) / 100 };
}
