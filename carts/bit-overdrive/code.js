export const crew = [
  ['Bit', 0, 'Overdrive lasts 25% longer', '#38ffff'],
  ['Magic', 600, 'Draws tokens from adjacent lanes', '#54adff'],
  ['Jumper', 1200, 'Swipe up again for a double jump', '#ffcf36'],
  ['Toby', 2000, 'Phase through one crash per run', '#c682ff'],
];
export const legends = [
  ['Retro Gold', 'Emerald pixels', '#6aff85'],
  ['Supernova', 'Solar flares and stardust', '#ffc04c'],
  ['Thunderstorm', 'Twin lightning bolts', '#63cdff'],
  ['Crimson Shadow', 'Silk ribbons and maple leaves', '#ff6175'],
];
export const skinCost = 500;
export function buySkin(save, id) {
  if (!legends[id] || !save.owned.includes(id) || save.skins.includes(id) || save.bank < skinCost)
    return false;
  save.bank -= skinCost;
  save.skins.push(id);
  save.wearing[id] = true;
  return true;
}
export function unlock(save, id) {
  const cost = crew[id][1];
  if (save.owned.includes(id) || save.bank < cost) return false;
  save.bank -= cost;
  save.owned.push(id);
  return true;
}
export const upgrades = [
  ['Overdrive', (level) => '+' + level * 0.5 + ' s per burst'],
  ['Magnet', (level) => '+' + level + ' s per pickup'],
  ['Shield cell', (level) => 'Shield after ' + (70 - level * 10) + ' tokens without one'],
  ['Token bonus', (level) => '+' + level * 20 + '% token payout'],
  ['Head start', (level) => 'Start with ' + level * 2 + ' / 20 charge'],
];
export const prices = [50, 125, 250, 450, 750];
export function buyUpgrade(save, index) {
  const cost = prices[save.levels[index]];
  if (!cost || save.bank < cost) return false;
  save.bank -= cost;
  save.levels[index]++;
  return true;
}
export function equip(g, levels) {
  if (g.trial || g.practice) return;
  const [drive, magnet, shield, bonus, start] = levels;
  g.duration += drive * 30;
  g.pull += magnet * 60;
  g.recharge = shield ? 70 - shield * 10 : 0;
  g.rate = bonus;
  g.charge = start * 2;
}
export function earnings(g, count) {
  return count + Math.floor((count * g.rate) / 5);
}
export const period = 360,
  start = 72,
  length = 108;
export const lip = 240,
  landing = 264;
export const worlds = [
  'Pixel Paradise',
  'Circuit City',
  'Overclock Foundry',
  'Frozen Cache',
  'Cosmic Core',
  'Danger Zone',
];
export const dangerZone = worlds.indexOf('Danger Zone');
export const powers = { guard: 'Shield', magnet: 'Magnet', rush: 'Speed boost', blaster: 'Star Blaster' };

// Sample independently of the obstacle RNG so drawing ahead never changes a run.
export function layout(g, d) {
  if (g?.arena && d >= g.arena)
    return { cycle: g.arena / period, p: d - g.arena, loop: 9999, ramp: 9999, curve: 0, world: g.home };
  const cycle = Math.floor(d / period),
    p = d - cycle * period;
  let hash = Math.imul((g?.route ?? 0) ^ cycle, 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0;
  const intro = cycle < 0 || (cycle === 0 && g?.tutorial !== false);
  const early = !intro && hash & 1;
  const loop = intro ? start : early ? 132 + 30 * ((hash >>> 4) % 3) : 42 + 30 * ((hash >>> 4) % 3);
  const ramp = intro ? lip : early ? 30 + 30 * ((hash >>> 7) % 2) : loop + 138 + 30 * ((hash >>> 7) % 3);
  return {
    cycle,
    p,
    loop,
    ramp,
    curve: intro ? 1 : (hash & 2 ? 1 : -1) * (0.68 + (hash % 53) / 100),
    world: g?.finish ? g.home : ((g?.home ?? 0) + Math.max(0, cycle)) % worlds.length,
  };
}
export function flight(d, g) {
  const { p, ramp } = layout(g, d);
  return p >= ramp && p < ramp + 24;
}
export function arc(d, g) {
  const { p, ramp } = layout(g, d);
  const u = (p - ramp) / 24;
  return u >= 0 && u < 1 ? 4 * u * (1 - u) : 0;
}
export function missionSet(round = 0) {
  const level = round % 6;
  return [
    ['Distance', 300 + level * 180, 100 + level * 25],
    ['Tokens', 30 + level * 12, 120 + level * 25],
    ['Power-ups', 2 + level, 140 + level * 25],
  ];
}
export function reward(progress, g) {
  const now = [Math.floor(g.d), g.coins, g.pickups];
  const delta = now.map((v, i) => v - g.counted[i]);
  g.counted = now;
  if (g.trial) return 0;
  if (!delta.some(Boolean)) return 0;
  const goals = missionSet(progress.round);
  let pay = 0;
  progress.values = progress.values.map((v, i) => {
    const [, target, reward] = goals[i];
    if (v < target && v + delta[i] >= target) pay += reward;
    return Math.min(target, v + delta[i]);
  });
  if (progress.values.every((v, i) => v === goals[i][1])) {
    progress.round++;
    progress.values = [0, 0, 0];
  }
  return pay;
}
// The drone commits to its marked lane before the player reaches it.
export function droneLane(o, d) {
  const u = Math.min(1, Math.max(0, (o.z - d - 14) / 20));
  return o.lane + (o.from - o.lane) * u * u * (3 - 2 * u);
}
export function create(id, seed, home = 0, tutorial = true) {
  return {
    id,
    seed,
    route: seed,
    tutorial,
    home,
    world: home,
    guard: false,
    duration: id === 0 ? 375 : 300,
    pull: 420,
    recharge: 0,
    cells: 0,
    rate: 0,
    magnet: 0,
    rush: 0,
    pickups: 0,
    blasts: 0,
    aliens: 0,
    counted: [0, 0, 0],
    bonus: 0,
    d: 0,
    x: 0,
    lane: 0,
    t: 0,
    air: 0,
    launchHeight: 0,
    slide: 0,
    recover: 0,
    slideAge: 0,
    strideTick: 0,
    style: 0,
    chain: 0,
    peak: 0,
    styleTokens: 0,
    tricks: 0,
    doubleTricks: 0,
    bursts: 0,
    closeCalls: 0,
    chainUntil: 0,
    move: null,
    turnFrom: null,
    turnTick: -100,
    feat: null,
    extra: false,
    shield: id === 3,
    coins: 0,
    charge: 0,
    boost: 0,
    dead: false,
    items: [],
    next: 12,
    notice: '',
    until: 0,
  };
}
function fill(g) {
  while (g.next < g.d + 125 && (!g.finish || g.next < g.finish)) {
    const z = g.next,
      { p, loop, ramp, cycle, world } = layout(g, z);
    g.next += 6;
    if (g.arena && z >= g.arena) {
      const wave = g.waves.find((w) => w.z === z);
      if (wave) {
        for (let lane = -1; lane <= 1; lane++) {
          if (lane !== wave.safe) g.items.push({ z, lane, type: wave.type, boss: true });
        }
      }
      continue;
    }
    g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
    const lane = (g.seed % 3) - 1;
    if (p === 0) {
      g.items.push({ z, lane: 0, type: 'coin' });
      continue;
    }
    const danger = world === dangerZone;
    const guided = !danger && g.tutorial && cycle === 0;
    // Refill before each group, including the center line through loops and jumps.
    if (danger && p % 90 === 12) {
      const straight = (p < ramp || p > ramp + 30) && (p < loop - 18 || p > loop + length + 24);
      g.items.push({ z, lane: p === 12 || !straight ? 0 : lane, type: 'blaster' });
      continue;
    }
    if (p >= ramp && p <= ramp + 30) {
      if (p < ramp + 24) g.items.push({ z, lane: 0, type: 'coin' });
      continue;
    }
    if (p > loop - 18 && p < loop + length + 24) {
      if (p % 12 === 0) g.items.push({ z, lane: 0, type: 'coin' });
      continue;
    }
    if ((guided && z === 48) || (!guided && p % 90 === 12) || (guided && z === 282)) {
      g.items.push({
        z,
        lane: z === 48 ? 0 : z === 282 ? -1 : lane,
        type: z === 282 ? 'guard' : z === 48 ? 'magnet' : ['guard', 'magnet', 'rush'][(g.seed >>> 10) % 3],
      });
      continue;
    }
    // Keep a mixture of regular obstacles and packs on the safe straightaways.
    if (danger && p % 30 === 0 && (g.remix || p % 90 !== 0)) {
      const swarm = p % 90 === 30 && (g.remix || p === 30);
      for (let x = -1; x <= 1; x++) {
        if (swarm || x !== lane)
          g.items.push({ z, lane: x, type: 'alien', variant: (x + 1 + z / 30 + cycle) % 2 });
      }
      continue;
    }
    if ((guided && z === 300) || (!guided && p % 30 === 0 && (g.seed >>> 7) % 6 === 0)) {
      const target = z === 300 ? 0 : lane;
      g.items.push({ z, lane: target, from: target === 0 ? 1 : -target, type: 'drone' });
      continue;
    }
    if ((guided && z === 330) || (!guided && p % 30 === 0 && (g.seed >>> 5) % 5 === 0)) {
      // One open lane and a choice of jumping or sliding in the others.
      g.items.push(
        { z, lane: ((lane + 2) % 3) - 1, type: 'jump' },
        { z, lane: ((lane + 3) % 3) - 1, type: 'slide' },
      );
      continue;
    }
    if (p % 30 === 0) {
      const type =
        guided && z === 30
          ? 'jump'
          : guided && z === 210
            ? 'slide'
            : ['jump', 'slide', 'wall'][(g.seed >>> 8) % 3];
      const wide = g.d > 360 && type !== 'wall' && g.seed % 4 === 0;
      for (let i = -1; i <= 1; i++)
        if (wide || i === (guided && (z === 30 || z === 210) ? 0 : lane)) g.items.push({ z, lane: i, type });
    } else if (p % 30 === 6 || z === 12) g.line = z < 30 ? 0 : lane;
    if (p % 30 !== 0) g.items.push({ z, lane: g.line ?? 0, type: 'coin' });
  }
}
export function height(g) {
  if (flight(g.d, g)) {
    const u = ((g.d % period) - layout(g, g.d).ramp) / 24;
    return g.launchHeight * (1 - u) + 1.08 * arc(g.d, g);
  }
  const remaining = g.air / 52;
  return remaining * (g.launchHeight + 4 * (1 - remaining));
}
export const signatures = ['Bit Roll', 'Wheel Flip', 'Pulse Corkscrew', 'Shadow Somersault'];
export const chainWindow = 210;
export function airtime(g) {
  if (!flight(g.d, g)) return g.air;
  const remaining = layout(g, g.d).ramp + 24 - (g.d % period);
  // Conservative estimate even if Overdrive starts during a leap.
  return Math.ceil((remaining * 60) / (25 * 1.35));
}
function styleEvent(g, label, points, tokens = 0) {
  g.chain++;
  g.peak = Math.max(g.peak, g.chain);
  g.chainUntil = g.t + chainWindow;
  const multiplier = Math.min(5, g.chain);
  g.style += points * multiplier;
  if (!g.trial) g.styleTokens += tokens;
  g.feat = { label, points: points * multiplier, tokens: g.trial ? 0 : tokens, t: g.t };
}
export function act(g, key) {
  if (g.dead || g.finished) return;
  if (key === 'trick') {
    const left = airtime(g);
    if (!g.move && left >= 18) g.move = { start: g.t, duration: Math.min(32, left) };
    return;
  }
  if (key === 'left' || key === 'right') {
    const target = Math.max(-1, Math.min(1, g.lane + (key === 'left' ? -1 : 1)));
    if (target !== g.lane) {
      g.turnFrom = Math.round(g.x);
      g.turnTick = g.t;
      g.lane = target;
    }
  }
  if (flight(g.d, g) && (key === 'up' || key === 'down')) return;
  if (key === 'up' && (!g.air || (g.id === 2 && !g.extra))) {
    g.launchHeight = height(g);
    g.extra = !!g.air;
    g.air = 52;
    g.slide = g.recover = 0;
  }
  if (key === 'down') {
    g.move = null;
    if (!g.slide) g.slideAge = g.recover;
    g.recover = 0;
    g.air = 0;
    g.slide = 46;
  }
  if (key === 'boost' && g.charge === 20) {
    g.charge = 0;
    g.boost = g.duration;
    g.bursts++;
  }
}
export function tick(g) {
  if (g.dead || g.finished) return;
  fill(g);
  g.t++;
  if (g.t >= g.chainUntil) g.chain = 0;
  g.x += Math.max(-0.125, Math.min(0.125, g.lane - g.x));
  if (g.air) g.air--;
  if (g.slide || g.air || flight(g.d, g) || g.recover) g.strideTick = 0;
  else g.strideTick += g.boost ? 1.25 : 1;
  if (g.recover) g.recover--;
  if (g.slide) g.slideAge++;
  if (g.slide && --g.slide === 0) g.recover = 6;
  if (g.boost) g.boost--;
  if (g.magnet) g.magnet--;
  if (g.rush) g.rush--;
  const { p, loop: entry, ramp } = layout(g, g.d);
  const takeoff = height(g);
  const loop = p >= entry && p < entry + length;
  g.d +=
    ((loop ? 36 : Math.min(25, 14 + g.d / 140) + (g.remix ? 3 : 0)) * (g.boost ? 1.35 : g.rush ? 1.22 : 1)) /
    60;
  if (g.arena && g.d >= g.arena) {
    const pace = g.bossPace;
    g.d = g.arena + (++g.bossTicks * pace) / 60;
  }
  if (g.finish && g.d >= g.finish) {
    g.d = g.finish;
    g.finished = true;
  }
  const world = layout(g, g.d).world;
  if (g.world !== world) {
    g.world = world;
    g.blasts = 0;
    g.changed = g.t;
    g.notice = worlds[world];
    g.until = g.t + 85;
  }
  if (p < ramp && flight(g.d, g)) {
    g.launchHeight = takeoff;
    g.extra = false;
    g.air = g.slide = 0;
    g.notice = ['Lagoon leap', 'Skybridge', 'Lava leap', 'Glacier gap', 'Orbital leap', 'Magma leap'][
      g.world
    ];
    g.until = g.t + 38;
  }
  // The Star Blaster chains through one pack when a monster enters the runner's lane.
  if (g.blasts && g.world === dangerZone && !g.bossTicks) {
    const enemy = g.items.find((o) => o.type === 'alien' && o.z - g.d <= 8 && Math.abs(o.lane - g.x) <= 0.5);
    if (enemy) {
      const pack = g.items.filter((o) => o.z === enemy.z && o.type === 'alien');
      g.items = g.items.filter((o) => !pack.includes(o));
      g.blasts--;
      g.aliens += pack.length;
      g.burstFx = { t: g.t, pack };
      styleEvent(g, 'Alien blast', 100 * pack.length, pack.length);
    }
  }
  // Resolve the whole row before awarding a dodge. Adjacent hazards
  // can share a distance and may still cause a collision.
  let clear = null;
  while (g.items.length && g.items[0].z <= g.d) {
    const o = g.items.shift(),
      delta = Math.abs(g.x - o.lane);
    if (powers[o.type]) {
      if (delta <= 0.5 || g.boost) {
        if (o.type === 'blaster') g.blasts = 3;
        else if (o.type === 'guard') {
          g.guard = true;
          g.cells = 0;
        } else g[o.type] = o.type === 'rush' ? 240 : g.pull;
        g.pickups++;
        g.notice = powers[o.type];
        g.until = g.t + 60;
      }
    } else if (o.type === 'coin') {
      if (delta < 0.51 || g.boost || g.magnet || g.rush || (g.id === 1 && delta <= 1.01)) {
        g.coins++;
        if (g.recharge && !g.guard && ++g.cells >= g.recharge) {
          g.guard = true;
          g.cells = 0;
          g.notice = 'Shield charged';
          g.until = g.t + 60;
        }
        if (!g.boost) g.charge = Math.min(20, g.charge + 1);
      }
    } else if (
      delta <= 0.5 &&
      !g.boost &&
      !g.rush &&
      !(o.type === 'jump' && height(g) >= 0.15) &&
      !(o.type === 'slide' && g.slide)
    ) {
      g.chain = 0;
      g.move = g.feat = clear = null;
      if (!g.shield && !g.guard) {
        g.crash = o.type;
        g.dead = true;
        return;
      }
      if (g.finish) g.saves++;
      g.notice = g.guard ? 'Shield save' : 'Shadow dash';
      if (g.guard) g.guard = false;
      else g.shield = false;
      g.until = g.t + 60;
      while (g.items[0]?.z === o.z) g.items.shift();
    } else if (!g.boost && !g.rush) {
      if (delta <= 0.5) clear = [o.type === 'jump' ? 'Jump' : 'Slide', 100];
      else if (!clear && g.turnFrom === o.lane && g.t - g.turnTick <= 36) {
        const near =
          g.t - g.turnTick <= 9 &&
          !(o.type === 'jump' && height(g) >= 0.15) &&
          !(o.type === 'slide' && g.slide);
        clear = near ? ['Near miss', 250, 1] : ['Dodge', 100];
      }
    }
  }
  if (clear) {
    if (clear[2]) g.closeCalls++;
    styleEvent(g, ...clear);
    g.turnFrom = null;
  }
  if (g.move && !g.air && !flight(g.d, g)) {
    if (g.t - g.move.start >= g.move.duration) {
      g.tricks++;
      if (g.extra) g.doubleTricks++;
      styleEvent(g, signatures[g.id], 200, 2);
    }
    g.move = null;
  }
  if (g.waves?.[g.hits]?.z <= g.d) {
    g.hits++;
    g.pulse = g.t;
  }
}

// L, C and R denote the open lane. J and S span all three lanes.
export const bosses = [
  ['Clawbyte', 'Jump the surf and slip between the claws.', 'JCJLJ', 36, '#53fff8'],
  ['Voltwing', 'Slide below the neon sweep. Follow the openings.', 'SLCRSL', 36, '#ff68e1'],
  ['Kiln King', 'Alternate jumps and slides through the furnace.', 'JSJRJSJ', 30, '#ffaf36'],
  ['Frostfeather', 'Thread the ice walls and duck the wing sweep.', 'LCRSCLSR', 30, '#79eaff'],
  ['Orbitron', 'Read the shifting lanes, jumps and slides.', 'RSJLCRJSLJ', 30, '#e799ff'],
  ['Infernox', 'Dodge magma pulses to return fire.', 'JLRSCJSLCRSJ', 30, '#ffad47'],
];
const rematches = [
  [117, 51, 'JRJCLJRJ'],
  [418, 76, 'SRCSLCRSL'],
  [811, 85, 'JSLSJRJSJS'],
  [135, 110, 'RCSLCRSCLSR'],
  [791, 140, 'SLJCRSJLCRJSJL'],
  [600, 158, 'RJSLCJRSJLCRSJLJ'],
];
export function bossWaves(stage, arena, remix = false) {
  const pattern = remix ? rematches[stage][2] : bosses[stage][2];
  const spacing = remix ? 30 : bosses[stage][3];
  return Array.from(pattern, (symbol, i) => ({
    z: arena + 48 + spacing * i,
    safe: 'LCR'.includes(symbol) ? 'LCR'.indexOf(symbol) - 1 : null,
    type: symbol === 'J' ? 'jump' : symbol === 'S' ? 'slide' : 'wall',
    prompt: { J: '↑  Jump', S: '↓  Slide', L: '←  Left lane', C: 'Center lane', R: 'Right lane  →' }[symbol],
  }));
}
// Tour routes use stable seeds for repeatable time attacks.
export const tour = [
  { seed: 57, distance: 360, target: 22 },
  { seed: 703, distance: 720, target: 46 },
  { seed: 852, distance: 720, target: 56 },
  { seed: 2442, distance: 1080, target: 78 },
  { seed: 179, distance: 1440, target: 110 },
  { seed: 592, distance: 1800, target: 124 },
].map(({ seed, distance: arena, target }, stage) => ({
  seed,
  arena,
  target,
  distance: bossWaves(stage, arena).at(-1).z + 36,
}));
export const legendaryTour = rematches.map(([seed, target], stage) => {
  const arena = tour[stage].arena + period;
  return { seed, target, arena, distance: bossWaves(stage, arena, true).at(-1).z + 36 };
});
export function tourOpen(save, stage, remix) {
  return remix ? !!save.records[stage]?.stars : stage === 0 || !!save.records[stage - 1]?.stars;
}
export function tourRun(id, stage, trial = false, practice = false, remix = false) {
  const route = (remix ? legendaryTour : tour)[stage];
  const run = create(id, route.seed, stage, stage === 0 && !remix);
  const arena = route.arena;
  if (practice) Object.assign(run, { d: arena, next: arena, tutorial: false, counted: [arena, 0, 0] });
  return Object.assign(run, {
    trial: trial || practice,
    practice,
    arena,
    remix,
    target: route.target,
    bossPace: 16 + stage + (remix ? 3 : 0),
    waves: bossWaves(stage, arena, remix),
    hits: 0,
    bossTicks: 0,
    finish: route.distance,
    finished: false,
    saves: 0,
  });
}
export function awardTour(g, save) {
  if (!g.finished || g.trial) return null;
  if (g.remix && !tourOpen(save, g.home, true)) return null;
  const records = g.remix ? (save.legendaryRecords ??= []) : save.records;
  const previous = records[g.home] ?? { stars: 0, time: Infinity };
  const stars = 1 + Number(g.coins >= g.target) + Number(g.saves === 0);
  const best = Math.max(previous.stars, stars);
  const bonus = (best - previous.stars) * 100;
  const priorTime = previous.boss ? previous.time : Infinity;
  const time = Math.min(priorTime, g.t);
  records[g.home] = { stars: best, time, boss: true };
  save.bank += bonus;
  return { unlocked: !g.remix && !previous.stars, stars, bonus, time, record: g.t < priorTime };
}

// Calendar days are numbered from local date components, so DST does not
// shorten or extend the sequence. A run keeps the day it started on.
export function localDay(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}
export const dailyPrize = 250;
const objectives = [
  ['Tricks', 'tricks', 4, 'Land four tricks. Tap in midair.'],
  ['Tokens', 'coins', 18, 'Collect 18 track tokens. Bonus tokens are separate.'],
  ['Chain', 'peak', 3, 'Link three moves within 3.5 seconds of each other.'],
  ['Points', 'style', 1200, 'Earn 1,200 points. Chain tricks for a multiplier.'],
];
export function dailyCourse(day) {
  const seed = Math.imul(day, 0x9e3779b1) >>> 0;
  const [label, stat, target, tip] = objectives[day % objectives.length];
  return { day, seed, home: day % worlds.length, label, stat, target, tip, name: 'Daily sprint' };
}
export const trials = [
  {
    name: 'Redline',
    home: 0,
    seed: 57,
    label: 'Overdrive',
    stat: 'bursts',
    target: 1,
    tip: 'Charge Overdrive with tokens and fire it before the finish.',
    crown: 'Pixel Crown',
  },
  {
    name: 'Gravity Well',
    home: 4,
    seed: 703,
    label: 'Tokens',
    stat: 'coins',
    target: 30,
    tip: 'Collect 30 track tokens. Magic draws tokens from adjacent lanes.',
    crown: 'Orbit Crown',
  },
  {
    name: 'High Voltage',
    home: 2,
    seed: 852,
    label: 'Double tricks',
    stat: 'doubleTricks',
    target: 3,
    tip: 'Swipe up twice, then tap in the air. Land three double-jump tricks.',
    crown: 'Storm Crown',
  },
  {
    name: 'Ghost Steps',
    home: 1,
    seed: 109,
    label: 'Near misses',
    stat: 'closeCalls',
    target: 2,
    tip: 'Dodge twice at the last instant. Finish without a shield save or Shadow Dash.',
    crown: 'Eclipse Crown',
    clean: true,
  },
];
export function challengeRun(id, course, trial = false) {
  if (course.day == null && course.seed !== trials[id].seed) throw new Error('Wrong runner for challenge');
  return Object.assign(create(id, course.seed, course.home, false), {
    challenge: course,
    finish: period,
    finished: false,
    saves: 0,
    trial,
  });
}
export function progressText(g) {
  const c = g.challenge;
  return (
    c.label +
    ' ' +
    Math.min(g[c.stat], c.target) +
    ' / ' +
    c.target +
    (c.clean ? (g.saves ? ' · Save used' : ' · Clean') : '')
  );
}
export function awardChallenge(g, save) {
  const c = g.challenge;
  const clear = !!g.finished && !g.dead && g[c.stat] >= c.target && (!c.clean || !g.saves);
  if (!clear || g.trial) return { clear, first: false };
  if (c.day != null) {
    const first = save.daily?.day !== c.day;
    if (save.daily?.day > c.day) return { clear, first: false };
    if (first) {
      save.bank += dailyPrize;
      save.daily = { day: c.day, time: g.t };
    } else save.daily.time = Math.min(g.t, save.daily.time);
    return { clear, first };
  }
  const first = !save.crowns[g.id];
  if (first) save.crowned[g.id] = true;
  save.crowns[g.id] = Math.min(save.crowns[g.id] || Infinity, g.t);
  return { clear, first };
}
