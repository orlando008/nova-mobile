export const W = 400,
  H = 336,
  RIDER_X = 84,
  HZ = 60;
export const ROUTES = [
  {
    name: 'Foxglove Vale',
    art: 'meadow',
    time: 'Dusk',
    color: '#d77a59',
    sky: '#633c56',
    speed: 84,
    goal: 3,
    tolerance: 37,
    stops: [177, 96, 205, 129, 214],
    brief:
      'The astronomer has spotted a comet. Carry her invitations through the vale before the lamps go out.',
    advice: 'Fly through the envelope rings. Hold to climb, then lift your thumb to glide.',
    letters: [
      [
        'The Bell House',
        'Ada, bell keeper',
        'Five bells for the comet! I nearly woke the dormice ringing the sixth.',
      ],
      [
        'Poppy Mill',
        'Nell, night baker',
        'There will be honey cakes on the hill. I’ve packed the small one for your moth.',
      ],
      [
        'Bramble Bridge',
        'Pip, ferryman',
        'I’ll leave the last crossing lit for anyone coming up from the vale.',
      ],
      [
        'The Seed Library',
        'Rue, librarian',
        'The last entry was ninety years ago. I’m leaving a whole page for tonight.',
      ],
      [
        'West Windmill',
        'Otis, miller',
        'We saw your green wings from the sails. Next light’s across the falls.',
      ],
    ],
  },
  {
    name: 'Silverthread Falls',
    art: 'falls',
    time: 'Midnight',
    color: '#6599ae',
    sky: '#213955',
    speed: 98,
    goal: 4,
    tolerance: 32,
    stops: [121, 227, 109, 199, 107],
    brief:
      'Beyond the aqueduct, the watchkeepers have lost the sky behind the rain. Take them the comet’s bearings.',
    advice: 'Lanterns sway in the rain. Gray squalls scatter your sparks and push you downward.',
    letters: [
      [
        'Rain Gauge',
        'Ivo, rain reader',
        'A dry envelope in all this weather! The western cloud bank is already thinning.',
      ],
      [
        'The Viaduct',
        'Fern, bridge tender',
        'I hung a lamp from each arch. Follow their reflections if the mist comes down.',
      ],
      [
        'Spray House',
        'Sol, locksmith',
        'We turned the wheel together. You have a clear way up the spillway.',
      ],
      [
        'Blueglass Weir',
        'Mina, glassworker',
        'I made the telescope lens. Tell the keeper it has never missed a star.',
      ],
      ['The High Sluice', 'Kit, lookout', 'The way to the summit is open. I can see the dome from here.'],
    ],
  },
  {
    name: 'The Aurora Crown',
    art: 'summit',
    time: 'First light',
    color: '#ce8e99',
    sky: '#675175',
    speed: 108,
    goal: 4,
    tolerance: 31,
    stops: [213, 100, 194, 85, 158],
    brief:
      'The dome is opening. Fly the final dispatches above the cloudline and bring the valley’s greetings to the summit.',
    advice:
      'High winds move the rings. Gather three gold sparks for a wider delivery window at the next stop.',
    letters: [
      [
        'Roseglass Steps',
        'Bea, gardener',
        'All the night flowers opened on the same beat. I should have invited the bees.',
      ],
      [
        'Cloud Chapel',
        'Len, choirmaster',
        'We tried to sing the comet in. You arrived exactly on the high note.',
      ],
      [
        'The Brass Orrery',
        'Oona, clockmaker',
        'The little brass comet has waited years for its real twin to pass.',
      ],
      [
        'Dawn Terrace',
        'Finn, apprentice',
        'I saved you the front seat. Your moth can perch right on the railing.',
      ],
      [
        'The Observatory',
        'The astronomer',
        'Look up, little courier. That bright thread is the comet, and all the lights below are the friends you brought.',
      ],
    ],
  },
];
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const FIRST = 305,
  SPACING = [492, 501, 530];
export function stopX(route, index) {
  return FIRST + SPACING[route] * index;
}
export function ringY(f, i) {
  const base = ROUTES[f.route].stops[i];
  return base + [2, 13, 22][f.route] * Math.sin((f.tick / HZ) * (0.86 + f.route * 0.18) + i * 1.72);
}
export function createFlight(route) {
  const run = {
    route,
    tick: 0,
    x: 0,
    y: 170,
    vy: 0,
    charge: 0,
    motes: 0,
    score: 0,
    hits: 0,
    perfect: 0,
    next: 0,
    gust: 0,
    done: false,
    delivered: Array(5).fill(false),
    sparks: [],
    clouds: [],
    events: [],
  };
  for (let i = 0; i < 5; i++) {
    const stop = stopX(route, i),
      to = ROUTES[route].stops[i],
      from = i ? ROUTES[route].stops[i - 1] : 170;
    for (let j = 0; j < 3; j++) {
      const t = (j + 1) / 3;
      run.sparks.push({
        x: stop - 175 + j * 55,
        y: from + (to - from) * t + (j === 1 ? -10 : 0),
        used: false,
      });
    }
    if (route && i > 0)
      run.clouds.push({
        x: stop - 223,
        y: clamp((from + to) / 2 + (i % 2 ? 64 : -64), 63, H - 48),
        used: false,
      });
  }
  return run;
}
export function endX(route) {
  return stopX(route, 4) + 180;
}
export function cloudY(f, c) {
  return c.y + 10 * Math.sin((f.tick / HZ) * 1.7 + c.x);
}
export function step(f, held) {
  if (f.done) return;
  const r = ROUTES[f.route];
  f.tick++;
  f.events = [];
  if (f.gust > 0) f.gust--;
  const air = f.route === 2 ? 17 * Math.sin((f.tick / HZ) * 1.21) : 0;
  const target = (held ? -115 : 88) + air + (f.gust ? 95 : 0);
  f.vy += (target - f.vy) * 0.066;
  f.y = clamp(f.y + f.vy / HZ, 31, H - 29);
  if ((f.y === 31 && f.vy < 0) || (f.y === H - 29 && f.vy > 0)) f.vy = 0;
  f.x += r.speed / HZ;
  for (const s of f.sparks) {
    if (!s.used && Math.hypot(f.x - s.x, f.y - s.y) < 23) {
      s.used = true;
      f.charge = Math.min(3, f.charge + 1);
      f.motes++;
      f.score += 10;
      f.events.push({ type: f.charge === 3 ? 'charged' : 'spark', x: s.x, y: s.y });
    }
  }
  for (const c of f.clouds) {
    if (!c.used && Math.hypot(f.x - c.x, (f.y - cloudY(f, c)) * 1.15) < 35) {
      c.used = true;
      f.charge = 0;
      f.gust = 35;
      f.events.push({ type: 'squall', x: c.x, y: cloudY(f, c) });
    }
  }
  if (f.next < 5 && f.x >= stopX(f.route, f.next)) {
    const i = f.next++,
      y = ringY(f, i),
      offset = Math.abs(f.y - y),
      perfect = offset <= 13;
    const delivered = offset <= r.tolerance + (f.charge === 3 ? 18 : 0);
    if (delivered) {
      f.delivered[i] = true;
      f.hits++;
      f.perfect += Number(perfect);
      f.score += perfect ? 180 : 100;
    }
    f.events.push({
      type: delivered ? (perfect ? 'perfect' : 'delivery') : 'miss',
      i,
      x: stopX(f.route, i),
      y,
    });
    f.charge = 0;
  }
  if (f.x >= endX(f.route)) f.done = true;
}
export function grade(f) {
  return f.hits === 5 && f.perfect >= 3
    ? 'Gold'
    : f.hits === 5
      ? 'Silver'
      : f.hits >= ROUTES[f.route].goal
        ? 'Bronze'
        : 'Practice';
}
export function readRecords(raw) {
  return ROUTES.map((_, i) => {
    const v = raw?.[i] ?? {};
    const safe = (x, max) => (Number.isInteger(x) ? clamp(x, 0, max) : 0);
    return {
      hits: safe(v.hits, 5),
      score: safe(v.score, 1050),
      stamps: safe(v.stamps, 31),
      medal: ['Bronze', 'Silver', 'Gold'].includes(v.medal) ? v.medal : '',
    };
  });
}
export function routeOpen(route, records) {
  return route === 0 || (routeOpen(route - 1, records) && records[route - 1].hits >= ROUTES[route - 1].goal);
}
export function finishRecord(f, record) {
  if (!f.done) return;
  record.hits = Math.max(record.hits, f.hits);
  record.score = Math.max(record.score, f.score);
  const grades = ['', 'Bronze', 'Silver', 'Gold'],
    m = grade(f);
  if (grades.indexOf(m) > grades.indexOf(record.medal)) record.medal = m;
}
