import test from 'node:test';
import assert from 'node:assert/strict';
import { create, tick, act, unlock, height, droneLane, flight } from '../carts/bit-overdrive/code.js';
function advance(g, d) {
  while (!g.dead && g.d < d) tick(g);
}
test('opening jump, loop and slide', () => {
  const g = create(0, 12);
  advance(g, 25);
  act(g, 'up');
  advance(g, 204);
  act(g, 'down');
  advance(g, 222);
  assert(!g.dead);
  assert(g.coins >= 15);
});
test('earned currency only, no repeat spending', () => {
  const s = { bank: 599, owned: [0] };
  assert(!unlock(s, 1));
  s.bank++;
  assert(unlock(s, 1));
  s.bank = 4000;
  assert(!unlock(s, 1));
  assert.equal(s.bank, 4000);
});
test('runner perks', () => {
  const [bit, magic, jumper, toby] = [0, 1, 2, 3].map((i) => create(i, 5));
  for (const g of [bit, magic]) {
    act(g, 'left');
    advance(g, 20);
    g.charge = 20;
    act(g, 'boost');
  }
  assert(magic.coins > bit.coins);
  assert.equal(bit.boost, magic.boost * 1.25);
  act(jumper, 'up');
  tick(jumper);
  act(jumper, 'up');
  assert.equal(jumper.air, 52);
  tick(jumper);
  act(jumper, 'up');
  assert.equal(jumper.air, 51);
  advance(toby, 215);
  assert(!toby.shield && toby.dead);
});
test('Jumper takes off from his current height and lands after the second pulse', () => {
  const g = create(2, 11);
  act(g, 'up');
  for (let i = 0; i < 26; i++) tick(g);
  assert.equal(height(g), 1);
  act(g, 'up');
  assert.equal(height(g), 1);
  tick(g);
  assert(height(g) > 1);
  for (let i = 0; i < 51; i++) tick(g);
  assert.equal(height(g), 0);
  act(g, 'up');
  assert.equal(height(g), 0);
  assert(!g.extra);
});
test('all runners stay airborne over the gap, can steer and land before the drone', () => {
  for (let id = 0; id < 4; id++) {
    const g = create(id, 57);
    advance(g, 24);
    act(g, 'up');
    advance(g, 204);
    act(g, 'down');
    advance(g, 241);
    assert(flight(g.d));
    act(g, 'down');
    act(g, 'right');
    advance(g, 252);
    assert(height(g) > 1 && !g.slide && g.lane === 1);
    advance(g, 265);
    assert.equal(height(g), 0);
    const drone = g.items.find((o) => o.type === 'drone');
    assert.equal(droneLane(drone, 265), 1);
    assert.equal(droneLane(drone, 286), 0);
    advance(g, 301);
    assert(!g.dead);
    assert.equal(g.shield, id === 3);
    const pair = g.items.filter((o) => o.z === 330);
    assert.equal(new Set(pair.map((o) => o.lane)).size, 2);
  }
});
test('drone forces a dodge even mid-jump', () => {
  const g = create(0, 57);
  advance(g, 24);
  act(g, 'up');
  advance(g, 204);
  act(g, 'down');
  advance(g, 295);
  act(g, 'up');
  advance(g, 301);
  assert(g.dead && g.d >= 300 && g.d < 301);
});

import { poseFrame } from '../play/bit-overdrive/motion.mjs';
test('animation frames cover each action and slide recovery stays interruptible', () => {
  for (let id = 0; id < 4; id++) {
    const g = create(id, 42);
    g.next = 500;
    const frames = new Set();
    function watch(count, min, max) {
      while (count--) {
        const f = poseFrame(g);
        assert(Number.isInteger(f) && f >= min && f <= max);
        frames.add(f);
        tick(g);
      }
    }
    watch(40, 0, 23);
    act(g, 'up');
    watch(52, 24, 43);
    act(g, 'down');
    watch(46, 44, 63);
    assert.equal(frames.size, 64);
    assert.equal(g.slide, 0);
    assert.equal(poseFrame(g), 49);
    watch(6, 44, 49);
    assert.equal(poseFrame(g), 0);
    act(g, 'down');
    watch(25, 44, 63);
    const low = poseFrame(g);
    act(g, 'down');
    assert.equal(poseFrame(g), low);
    watch(46, 50, 63);
    act(g, 'up');
    assert.equal(poseFrame(g), 24);
  }
});

import { layout, reward, powers, period, arc, worlds, dangerZone } from '../carts/bit-overdrive/code.js';
test('seeded routes vary and keep takeoffs, landing zones and world changes clear', () => {
  const pairs = new Set();
  for (let seed = 0; seed < 100; seed++) {
    const g = create(0, seed, 3, false);
    for (let n = 0; n < 10; n++) {
      const d = n * period;
      const { loop, ramp, world } = layout(g, d);
      assert.equal(world, (3 + n) % worlds.length);
      assert(ramp + 24 < loop || ramp >= loop + 108);
      assert.equal(arc(d + ramp + 12, g), 1);
      assert.equal(flight(d + ramp + 24, g), false);
      pairs.add(loop + '-' + ramp);
    }
  }
  assert(pairs.size >= 12);
  const g = create(0, 321, 2, false);
  const seen = new Set();
  for (let i = 0; i < 6000; i++) {
    g.boost = 10;
    tick(g);
    seen.add(g.world);
    for (const o of g.items) {
      if (o.type === 'coin' || powers[o.type]) continue;
      const { p, ramp, loop } = layout(g, o.z);
      assert(p !== 0 && (p < ramp || p > ramp + 30) && (p < loop || p > loop + 108));
    }
  }
  assert.equal(seen.size, worlds.length);
});
test('trial progress stays isolated and each mission pays exactly once', () => {
  const progress = { round: 0, values: [0, 0, 0] };
  const g = create(0, 42);
  g.trial = true;
  g.d = 300;
  g.coins = 30;
  g.pickups = 2;
  assert.equal(reward(progress, g), 0);
  assert.deepEqual(progress.values, [0, 0, 0]);
  const run = create(0, 5);
  run.d = 300;
  assert.equal(reward(progress, run), 100);
  assert.equal(reward(progress, run), 0);
  run.coins = 30;
  run.pickups = 2;
  assert.equal(reward(progress, run), 260);
  assert.equal(progress.round, 1);
  assert.equal(reward(progress, run), 0);
});
test('shield absorbs one crash, magnet attracts distant tokens and rush protects the runner', () => {
  const g = create(0, 4);
  g.next = 999;
  function hit(type, lane = 0) {
    g.items.push({ type, lane, z: g.d });
    tick(g);
  }
  hit('guard');
  hit('wall');
  assert(!g.dead && !g.guard);
  hit('magnet');
  hit('coin', -1);
  assert.equal(g.coins, 1);
  hit('rush');
  hit('wall');
  assert(!g.dead);
  g.rush = 1;
  hit('wall');
  assert(g.dead);
});

import { tour, tourRun, awardTour, legendaryTour, tourOpen } from '../carts/bit-overdrive/code.js';
function raceWithBot(g) {
  while (!g.dead && !g.finished) {
    const upcoming = g.items.filter((o) => o.z - g.d < 11);
    const danger = upcoming.filter((o) => o.type !== 'coin' && !powers[o.type]);
    const target = upcoming.find((o) => o.type === 'coin' || powers[o.type]);
    let lane = target?.lane ?? g.lane;
    if (danger.length) {
      lane = [g.lane, 0, -1, 1].find((x) => !danger.some((o) => o.lane === x)) ?? g.lane;
      const hit = danger.find((o) => o.lane === lane);
      if (hit && hit.z - g.d < 5 && !g.air && !g.slide) act(g, hit.type === 'jump' ? 'up' : 'down');
    }
    if (lane !== g.lane) act(g, lane > g.lane ? 'right' : 'left');
    if (g.charge === 20) act(g, 'boost');
    tick(g);
  }
}
test('each normal finish unlocks only its Legendary rematch, including legacy records', () => {
  const save = { records: [{ stars: 1, time: 500 }], bank: 0 };
  assert(tourOpen(save, 0, true));
  assert(!tourOpen(save, 1, true));
  const race = tourRun(0, 1);
  Object.assign(race, { finished: true, trial: true, t: 1000, saves: 1 });
  assert.equal(awardTour(race, save), null);
  assert(!tourOpen(save, 1, true));
  race.trial = false;
  assert(awardTour(race, save).unlocked);
  assert(!awardTour(race, save).unlocked);
  assert(tourOpen(save, 1, true));
  assert(!tourOpen(save, 2, true));
  const locked = tourRun(0, 2, false, false, true);
  locked.finished = true;
  assert.equal(awardTour(locked, save), null);
});
test('all four runners can three-star every Legendary race with separate records and rewards', () => {
  for (let id = 0; id < 4; id++) {
    const records = tour.map(() => ({ stars: 1, time: 900, boss: true }));
    const save = { records: structuredClone(records), bank: 0 };
    for (let i = 0; i < tour.length; i++) {
      const g = tourRun(id, i, false, false, true);
      assert(g.finish > tour[i].distance && g.target > tour[i].target);
      assert(g.waves.length > tourRun(id, i).waves.length);
      raceWithBot(g);
      assert(g.finished);
      assert.equal(g.d, legendaryTour[i].distance);
      assert.equal(g.hits, g.waves.length);
      assert.equal(awardTour(g, save).stars, 3);
      assert.equal(awardTour(g, save).bonus, 0);
      assert.equal(save.legendaryRecords[i].time, g.t);
      assert.deepEqual(save.records, records);
    }
    assert.equal(save.bank, tour.length * 300);
  }
});
test('Bit can earn every World Tour star using normal input and the next 11 meters', () => {
  const save = { records: [], bank: 0 };
  for (let i = 0; i < tour.length; i++) {
    const g = tourRun(0, i);
    raceWithBot(g);
    assert.equal(g.d, tour[i].distance);
    assert.equal(g.world, i);
    assert.equal(awardTour(g, save).stars, 3);
    assert.equal(awardTour(g, save).bonus, 0);
  }
  assert.equal(save.bank, tour.length * 300);
});
test('tour rewards only improvements, keeps fastest finish and excludes trials and crashes', () => {
  const save = { records: [], bank: 0 };
  const g = tourRun(0, 0);
  assert.equal(awardTour(g, save), null);
  Object.assign(g, { finished: true, t: 1200, saves: 1 });
  assert.equal(awardTour(g, save).bonus, 100);
  Object.assign(g, { t: 1250, coins: 44, saves: 0 });
  assert.equal(awardTour(g, save).bonus, 200);
  Object.assign(g, { t: 900, trial: true });
  assert.equal(awardTour(g, save), null);
  assert.deepEqual(save.records, [{ stars: 3, time: 1200, boss: true }]);
  assert.equal(save.bank, 300);
});

test('every practice boss is beatable without powers, saves or rewards by all runners', () => {
  for (const remix of [true, false])
    for (let i = 0; i < tour.length; i++)
      for (let id = 0; id < 4; id++) {
        const g = tourRun(id, i, false, true, remix);
        const progress = { round: 0, values: [0, 0, 0] };
        while (!g.dead && !g.finished) {
          const attack = g.waves[g.hits];
          if (attack && attack.z - g.d < 8) {
            if (attack.safe !== null) {
              if (g.lane !== attack.safe) act(g, attack.safe > g.lane ? 'right' : 'left');
            } else if (!g.air && !g.slide) act(g, attack.type === 'jump' ? 'up' : 'down');
          }
          tick(g);
        }
        assert(g.finished);
        assert.equal(g.saves, 0);
        assert.equal(g.hits, g.waves.length);
        assert.equal(awardTour(g, { records: [], bank: 0 }), null);
        assert.equal(reward(progress, g), 0);
        assert.deepEqual(progress.values, [0, 0, 0]);
      }
});
test('a missed wave costs a life or exactly one save', () => {
  const bit = tourRun(0, 0, true, true);
  advance(bit, bit.arena + 50);
  assert(bit.dead && bit.hits === 0);
  const toby = tourRun(3, 0, true, true);
  advance(toby, toby.arena + 50);
  assert(!toby.dead && toby.hits === 1 && toby.saves === 1);
});

import { buyUpgrade, equip, earnings } from '../carts/bit-overdrive/code.js';
test('upgrades cap at five and never inflate tour counts or trial rewards', () => {
  const save = { levels: [0, 0, 0, 0, 0], bank: 49 };
  assert.equal(buyUpgrade(save, 0), false);
  save.bank = 10000;
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) assert.ok(buyUpgrade(save, i));
    assert.equal(buyUpgrade(save, i), false);
  }
  assert.equal(save.bank, 1875);
  const g = create(0, 1);
  g.trial = true;
  equip(g, save.levels);
  assert.equal(g.charge, 0);
  assert.equal(earnings(g, 10), 10);
  g.trial = false;
  equip(g, save.levels);
  assert.equal(g.charge, 10);
  g.items = Array.from({ length: 20 }, () => ({ type: 'coin', lane: 0, z: 0 }));
  g.items.push({ type: 'magnet', lane: 0, z: 0 });
  tick(g);
  assert.equal(g.coins, 20);
  assert.equal(earnings(g, g.coins), 40);
  assert.ok(g.guard);
  assert.equal(g.magnet, 720);
  act(g, 'boost');
  assert.equal(g.boost, 525);
});

import { buySkin, skinCost } from '../carts/bit-overdrive/code.js';
test('legendary cosmetics require ownership, charge once and keep upgrades independent', () => {
  const s = { owned: [0], skins: [], wearing: [], bank: skinCost - 1, levels: [1, 0, 0, 0, 0] };
  assert.equal(buySkin(s, 0), false);
  s.bank = skinCost * 4;
  assert.equal(buySkin(s, 1), false);
  s.owned.push(1, 2, 3);
  for (const id of s.owned) {
    assert.ok(buySkin(s, id));
    assert.ok(s.wearing[id]);
    s.wearing[id] = false;
    assert.equal(buySkin(s, id), false);
  }
  assert.deepEqual(s.skins, [0, 1, 2, 3]);
  assert.deepEqual(s.levels, [1, 0, 0, 0, 0]);
  assert.equal(s.bank, 0);
});

import { chainWindow, signatures } from '../carts/bit-overdrive/code.js';
function emptyTrack(id = 0) {
  const g = create(id, 42);
  g.next = 10000;
  return g;
}
function steps(g, n) {
  for (let i = 0; i < n; i++) tick(g);
}
test('each signature lands once, with steering, and leaves route tokens alone', () => {
  for (let i = 0; i < 4; i++) {
    const g = emptyTrack(i);
    act(g, 'trick');
    assert.equal(g.move, null);
    act(g, 'up');
    steps(g, 8);
    act(g, 'trick');
    act(g, 'right');
    const first = g.move;
    steps(g, 8);
    act(g, 'trick');
    assert.equal(g.move, first);
    assert.equal(g.x, 1);
    steps(g, 35);
    assert.equal(g.styleTokens, 0);
    tick(g);
    assert.equal(g.feat.label, signatures[i]);
    assert.equal(g.tricks, 1);
    assert.equal(g.styleTokens, 2);
    assert.equal(g.coins, 0);
    assert.equal(g.style, 200);
  }
});
test('down cancels a trick, late requests are ignored and double jumping keeps one landing', () => {
  const g = emptyTrack(2);
  act(g, 'up');
  steps(g, 36);
  act(g, 'trick');
  assert.equal(g.move, null);
  act(g, 'up');
  act(g, 'trick');
  assert.ok(g.move);
  act(g, 'down');
  tick(g);
  assert.equal(g.tricks, 0);
  act(g, 'up');
  act(g, 'trick');
  steps(g, 20);
  act(g, 'up');
  steps(g, 52);
  assert.equal(g.tricks, 1);
  assert.equal(g.styleTokens, 2);
});
test('ramp tricks work in trials without a wallet reward', () => {
  const g = emptyTrack();
  g.d = 240;
  g.trial = true;
  act(g, 'trick');
  advance(g, 265);
  assert.equal(g.tricks, 1);
  assert.equal(g.styleTokens, 0);
});
test('only a last-second actual lane escape earns a near miss', () => {
  for (const n of [4, 5, 9, 10, 36, 37]) {
    const g = emptyTrack();
    g.items = [{ type: 'wall', z: ((n - 0.5) * 14) / 60, lane: 0 }];
    act(g, 'left');
    steps(g, n);
    assert.equal(g.dead, n === 4);
    assert.equal(g.closeCalls, Number(n === 5 || n === 9));
    assert.equal(g.styleTokens, g.closeCalls);
    assert.equal(g.style, n === 4 || n === 37 ? 0 : n <= 9 ? 250 : 100);
  }
  const g = emptyTrack();
  g.items = [{ type: 'drone', z: 1, lane: 1, from: 0 }];
  steps(g, 5);
  assert.equal(g.style, 0);
});
test('a row scores once, multiplier caps, saves and timeouts break chains', () => {
  const g = emptyTrack();
  for (let i = 0; i < 6; i++) {
    act(g, 'down');
    g.items = [-1, 0, 1].map((lane) => ({ type: 'slide', z: g.d + 0.1, lane }));
    tick(g);
  }
  assert.equal(g.peak, 6);
  assert.equal(g.style, 2000);
  g.guard = true;
  g.items = [{ type: 'wall', z: g.d + 0.1, lane: 0 }];
  tick(g);
  assert.equal(g.chain, 0);
  g.items = [{ type: 'slide', z: g.d + 0.1, lane: 0 }];
  tick(g);
  assert.equal(g.chain, 1);
  steps(g, chainWindow);
  assert.equal(g.chain, 0);
  g.boost = 40;
  g.items = [{ type: 'wall', z: g.d + 1, lane: 0 }];
  act(g, 'right');
  steps(g, 8);
  assert.equal(g.chain, 0);
});

import {
  localDay,
  dailyCourse,
  dailyPrize,
  trials,
  challengeRun,
  awardChallenge,
} from '../carts/bit-overdrive/code.js';
test('calendar days rotate at local midnight and each daily reward pays once', () => {
  const before = localDay(new Date(2026, 11, 12, 23, 59)),
    after = localDay(new Date(2026, 11, 13, 0, 0));
  assert.equal(after, before + 1);
  const c = dailyCourse(before);
  assert.deepEqual(c, dailyCourse(before));
  assert.notEqual(c.seed, dailyCourse(after).seed);
  const save = { bank: 0 };
  const g = challengeRun(0, c);
  g.finished = true;
  g.t = 1300;
  assert.ok(!awardChallenge(g, save).clear);
  g[c.stat] = c.target;
  assert.ok(awardChallenge(g, save).first);
  g.t = 1200;
  assert.ok(!awardChallenge(g, save).first);
  assert.equal(save.daily.time, 1200);
  const next = challengeRun(0, dailyCourse(after), true);
  next.finished = true;
  next[next.challenge.stat] = next.challenge.target;
  assert.ok(!awardChallenge(next, save).first);
  assert.equal(save.bank, dailyPrize);
  next.trial = false;
  assert.ok(awardChallenge(next, save).first);
  assert.ok(!awardChallenge(g, save).first);
  assert.equal(save.bank, dailyPrize * 2);
});
test('every legendary challenge can be cleared using inputs without upgrades', () => {
  const save = { crowns: [], crowned: [], bank: 0 };
  trials.forEach((c, i) => {
    const g = challengeRun(i, c);
    let previous = -1;
    while (!g.dead && !g.finished && g.t < 1800) {
      const at = (d) => previous < d && g.d >= d;
      if (i === 0) {
        if (g.charge === 20) act(g, 'boost');
        if (at(326)) act(g, 'down');
      }
      if (i === 1 && at(115)) act(g, 'up');
      if (i === 2) {
        if (at(80)) act(g, 'left');
        if (at(242)) act(g, 'right');
        if (at(265)) act(g, 'down');
        if (at(325)) act(g, 'right');
        if ([1, 107, 150, 192].some(at)) act(g, 'up');
        if (g.air === 39) {
          act(g, 'up');
          act(g, 'trick');
        }
      }
      if (i === 3) {
        if (at(10) || at(118.4)) act(g, 'left');
        if (at(28.4) || at(290)) act(g, 'right');
      }
      previous = g.d;
      tick(g);
    }
    assert.ok(g.finished, c.name + ' stopped at ' + g.d);
    g.trial = true;
    assert.equal(awardChallenge(g, save).first, false);
    assert.equal(save.crowns[i], undefined);
    g.trial = false;
    assert.ok(awardChallenge(g, save).first, c.name + ' ' + g[c.stat]);
    assert.equal(save.crowned[i], true);
    save.crowned[i] = false;
    assert.equal(awardChallenge(g, save).first, false);
    assert.equal(save.crowned[i], false);
    if (i === 3) {
      g.saves = 1;
      assert.equal(awardChallenge(g, save).clear, false);
    }
  });
});

import { crew, missionSet } from '../carts/bit-overdrive/code.js';
test('first mission set and daily payout cover Magic without spending track pickups', () => {
  const s = { bank: dailyPrize + missionSet(0).reduce((sum, goal) => sum + goal[2], 0), owned: [0] };
  assert.ok(unlock(s, 1));
  assert.equal(s.bank, 10);
  assert.deepEqual(
    crew.map((r) => r[1]),
    [0, 600, 1200, 2000],
  );
});
test('only fatal obstacles set the crash tip', () => {
  for (const type of ['jump', 'wall', 'slide', 'drone']) {
    const g = emptyTrack();
    g.items = [
      { z: 0.1, lane: 0, type },
      { z: 0.4, lane: 0, type },
    ];
    g.guard = true;
    tick(g);
    assert.equal(g.crash, undefined);
    tick(g);
    assert.equal(g.crash, type);
    assert.ok(g.dead);
  }
});

test('Danger Zone follows Cosmic Core, with its own Legendary unlock and more aliens', () => {
  const save = { records: [], bank: 0 };
  assert.equal(worlds[dangerZone - 1], 'Cosmic Core');
  assert(!tourOpen(save, dangerZone, false));
  save.records[dangerZone - 1] = { stars: 1 };
  assert(tourOpen(save, dangerZone, false));
  assert(!tourOpen(save, dangerZone, true));
  const counts = [];
  for (const remix of [false, true]) {
    const g = tourRun(0, dangerZone, false, false, remix);
    const aliens = new Set();
    while (!g.finished && !g.dead) {
      g.boost = 10;
      tick(g);
      for (const o of g.items) if (o.type === 'alien') aliens.add(o);
    }
    assert(g.finished && g.aliens > 0);
    counts.push(aliens.size);
    assert(awardTour(g, save));
    assert(tourOpen(save, dangerZone, true));
  }
  assert(counts[0] >= 40 && counts[1] > counts[0]);
});
test('a winged star loads three blasts, each pack costs one and trials pay nothing', () => {
  for (const trial of [true, false]) {
    const g = tourRun(0, dangerZone, trial);
    advance(g, 13);
    assert.equal(g.blasts, 3);
    advance(g, 24);
    assert.equal(g.aliens, 3);
    assert.equal(g.blasts, 2);
    assert.equal(g.styleTokens, trial ? 0 : 3);
    assert(!g.items.some((o) => o.z === 30));
  }
  const empty = tourRun(0, dangerZone);
  act(empty, 'left');
  advance(empty, 31);
  assert.equal(empty.crash, 'alien');
  assert.equal(empty.aliens, 0);
});
test('all runners can clear normal Danger Zone without upgrades', () => {
  for (let id = 0; id < 4; id++) {
    const g = tourRun(id, dangerZone);
    raceWithBot(g);
    assert(g.finished && g.coins >= g.target && g.saves === 0 && g.aliens > 0);
  }
});
