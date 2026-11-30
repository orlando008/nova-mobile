import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES as GYM_SPECIES } from '../carts/novamon/assets/data.mjs';
import { CONFIG as C, DECOR, DISHES, ROOMS, SPECIES, STATIONS, STARTERS, TYPES, VISITORS } from '../carts/novamon-cafe/assets/data.mjs';
import {
  advance, appealFor, assign, befriend, buyDecor, buyRoom, decorAvailable, eligibleVisitors, newCafe, placeDecor,
  resumeClock, rush, setMenu, upgradeStation, workSpeed,
} from '../carts/novamon-cafe/code.js';
import { defaultSave, migrate } from '../play/novamon-cafe/save.mjs';

const setup = (starter = 'embercub', seed = 73) => newCafe({ starter, seed });
const advanceSteps = (cafe, milliseconds, increment) => {
  const end = cafe.clock + milliseconds;
  for (let at = cafe.clock + increment; at <= end; at += increment) cafe = advance(cafe, at);
  return cafe;
};

test('phase one matches the 45 Gym Challenge species and makes 15 available', () => {
  assert.equal(VISITORS.length, 15);
  assert.equal(Object.keys(SPECIES).length, 45);
  for (const [id, species] of Object.entries(SPECIES)) {
    assert.equal(species.name, GYM_SPECIES[id].name);
    assert.equal(species.type, GYM_SPECIES[id].type);
    assert.equal(species.style, { Striker: 'Quick', Bruiser: 'Hearty', Tank: 'Steady' }[GYM_SPECIES[id].role]);
    assert.ok(DISHES[species.favorite]);
  }
  for (const type of TYPES) assert.equal(Object.values(SPECIES).filter(mon => mon.type === type).length, 3);
  for (const id of VISITORS) assert.ok(Object.values(STATIONS).some(station => station.types.includes(SPECIES[id].type)));
  for (const room of Object.values(ROOMS)) {
    assert.ok(room.stations.every(id => STATIONS[id]));
    assert.ok(room.slots.every(slot => Object.values(DECOR).some(decor => decor.slot === slot)));
  }
  for (const dish of Object.values(DISHES)) {
    assert.ok(STATIONS[dish.station]);
    assert.ok(!dish.ingredient || dish.ingredient in setup().pantry);
  }
});

test('the first fitting starter order and rush have fixed completion times', () => {
  const cafe = setup();
  assert.equal(workSpeed(cafe, 'embercub', 'oven'), 1.5);
  assert.equal(workSpeed(cafe, 'embercub', 'tea', true), 1.5);
  const slow = advance(cafe, 1000);
  assert.equal(slow.records.dishes, 0);
  assert.equal(slow.orders[0].remaining, 6.5);
  const rushed = rush(slow, slow.orders[0].id);
  assert.equal(advance(rushed, 4000).records.dishes, 1);
  assert.equal(advance(slow, 5000).records.dishes, 0);
  assert.equal(advance(slow, 6000).records.dishes, 1);
  assert.equal(cafe.id, 0);
});

test('a missing ingredient never blocks cooking another order, and rush updates priority', () => {
  const cafe = setup();
  cafe.nextCustomer = 500;
  cafe.orders = ['berry-tart', 'ember-bun', 'ember-bun'].map((dish, i) => ({
    id: i + 1, dish, remaining: DISHES[dish].time, worker: null, prepared: false, customer: i + 1,
  }));
  const next = advance(cafe, 1000);
  assert.equal(next.orders[0].worker, null);
  assert.equal(next.orders[1].worker, 'embercub');
  assert.deepEqual(rush(next, 3).orders.map(order => order.id), [3, 1, 2]);
});

test('tired staff rest and recover, while a full bench leaves a slower cook on shift', () => {
  const cafe = setup();
  cafe.mons.embercub.energy = 10;
  const resting = advance(cafe, 1000);
  assert.equal(resting.mons.embercub.resting, true);
  assert.equal(resting.orders[0].worker, null);
  assert.ok(advance(resting, 235000).records.dishes > 0);
  const full = setup();
  full.mons.embercub.energy = 10;
  full.mons.tidal = { ...full.mons.embercub, resting: true };
  full.mons.mosshell = { ...full.mons.embercub, resting: true };
  const working = advance(full, 1000);
  assert.equal(working.mons.embercub.resting, false);
  assert.equal(working.orders[0].remaining, 7.25);
});

test('an eligible visitor requires enough appeal, a room, an unlocked dish and a new species', () => {
  let cafe = { ...setup(), level: 4, coins: 1000 };
  assert.ok(!eligibleVisitors(cafe).includes('voltkit'));
  cafe = buyRoom(cafe, 'espresso');
  assert.equal(appealFor(cafe).Electric, 2);
  assert.ok(!eligibleVisitors(cafe).includes('voltkit'));
  cafe = placeDecor(buyDecor(cafe, 'lightning-print'), 'espresso', 0, 'lightning-print');
  assert.ok(eligibleVisitors(cafe).includes('voltkit'));
  const next = { ...cafe, mons: { ...cafe.mons, voltkit: { energy: 100 } } };
  assert.ok(!eligibleVisitors(next).includes('voltkit'));
  assert.ok(!eligibleVisitors(cafe).some(id => ['wickwisp', 'globfrog', 'psyolotl'].includes(id)));
});

test('room purchases, station upgrades and stored decor preserve the economy', () => {
  let cafe = { ...setup(), level: 2, coins: 750 };
  cafe = placeDecor(cafe, 'ground', 2, 'meadow-cups');
  assert.equal(decorAvailable(cafe, 'meadow-cups'), 0);
  cafe = buyRoom(cafe, 'garden');
  assert.equal(cafe.coins, 600);
  assert.equal(placeDecor(cafe, 'garden', 2, 'meadow-cups'), cafe);
  cafe = placeDecor(placeDecor(cafe, 'ground', 2, null), 'garden', 2, 'meadow-cups');
  assert.equal(cafe.rooms.garden.decor[2], 'meadow-cups');
  const bigger = upgradeStation(cafe, 'oven');
  assert.equal(bigger.coins, 200);
  assert.deepEqual(bigger.stations.oven.slots, ['embercub', null]);
  assert.equal(upgradeStation(bigger, 'oven'), bigger);
  assert.equal(assign(bigger, 'embercub', 'tea').stations.oven.slots[0], null);
  assert.equal(setMenu(bigger, 'berry-tart', true).menu['berry-tart'], true);
});

test('whole-second and fractional updates reproduce one long step', () => {
  const cafe = setup();
  const bulk = advance(cafe, 600000);
  assert.deepEqual(advanceSteps(cafe, 600000, 1000), bulk);
  assert.deepEqual(advanceSteps(cafe, 600000, 250), bulk);
  assert.equal(advance(bulk, 200), bulk);
  assert.equal(resumeClock(bulk, 910000).elapsed, bulk.elapsed);
});

test('the saved opening is deterministic and fits in five minutes with every starter', () => {
  function opening(starter, seed) {
    let cafe = placeDecor(setup(starter, seed), 'ground', 2, 'meadow-cups');
    for (let seconds = 1; seconds <= 300; seconds++) {
      cafe = advance(cafe, seconds * 1000);
      if (cafe.visitors.find(v => v.tutorial)) cafe = befriend(cafe, cafe.visitors.find(v => v.tutorial).id);
      if (cafe.mons.patchpuff && cafe.level >= 2 && cafe.coins >= ROOMS.garden.cost) return buyRoom(cafe, 'garden');
    }
    return cafe;
  }
  for (const starter of STARTERS) {
    for (let seed = 0; seed < 24; seed++) {
      const cafe = opening(starter, seed);
      assert.ok(cafe.rooms.garden, starter + ' garden at seed ' + seed);
      assert.ok(cafe.mons.patchpuff);
    }
  }
  const season = opening('mosshell', 9);
  assert.deepEqual(opening('mosshell', 9), season);
  const saved = { ...defaultSave(), cafe: season };
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(saved))), saved);
  assert.equal(migrate({ format: 1, settings: { music: 0 } }).settings.reducedMotion, false);
});
