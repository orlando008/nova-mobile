import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES as GYM_SPECIES } from '../carts/novamon/assets/data.mjs';
import { CONFIG as C, DECOR, DISHES, ROOMS, SPECIES, STATIONS, STARTERS, TYPES } from '../carts/novamon-cafe/assets/data.mjs';
import {
  advance, appealFor, assign, befriend, buyDecor, buyRoom, decorAvailable, eligibleVisitors, newCafe, placeDecor,
  catchUp, resumeClock, rush, setMenu, upgradeStation, workSpeed, treat, treatAvailability, friendshipLevel,
  dishInfo, isNight, untilLightChange,
} from '../carts/novamon-cafe/code.js';
import { defaultSave, migrate, combineSummaries } from '../play/novamon-cafe/save.mjs';

const setup = (starter = 'embercub', seed = 73) => newCafe({ starter, seed });
const advanceSteps = (cafe, milliseconds, increment) => {
  const end = cafe.clock + milliseconds;
  for (let at = cafe.clock + increment; at <= end; at += increment) cafe = advance(cafe, at);
  return cafe;
};

test('the café matches all 45 Gym Challenge species and gives each a fitting station', () => {
  assert.equal(Object.keys(SPECIES).length, 45);
  for (const [id, species] of Object.entries(SPECIES)) {
    assert.equal(species.name, GYM_SPECIES[id].name);
    assert.equal(species.type, GYM_SPECIES[id].type);
    assert.equal(species.style, { Striker: 'Quick', Bruiser: 'Hearty', Tank: 'Steady' }[GYM_SPECIES[id].role]);
    assert.ok(DISHES[species.favorite]);
  }
  for (const type of TYPES) assert.equal(Object.values(SPECIES).filter(mon => mon.type === type).length, 3);
  for (const id of Object.keys(SPECIES)) assert.ok(Object.values(STATIONS).some(station => station.types.includes(SPECIES[id].type)));
  for (const room of Object.values(ROOMS)) {
    assert.ok(room.stations.every(id => STATIONS[id]));
    assert.ok(room.slots.every(slot => Object.values(DECOR).some(decor => decor.slot === slot)));
  }
  for (const dish of Object.values(DISHES)) {
    assert.ok(STATIONS[dish.station]);
    assert.ok(dish.ingredients.every(ingredient => ingredient in setup().pantry));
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

test('treats refill energy, build friendship, and have a cooldown', () => {
  const cafe = setup();
  cafe.mons.embercub.energy = 55;
  cafe.mons.embercub.friendship = 39;
  cafe.nextCustomer = 500;
  const queued = treat(cafe, 'embercub');
  assert.equal(queued.orders[0].treat, 'embercub');
  assert.equal(treatAvailability(queued, 'embercub').pending, true);
  assert.equal(treat(queued, 'embercub'), queued);
  const fed = advance(queued, 6000);
  assert.equal(fed.mons.embercub.energy, 100);
  assert.equal(fed.mons.embercub.friendship, 65);
  assert.equal(friendshipLevel(fed.mons.embercub), 2);
  assert.ok(Math.abs(workSpeed(fed, 'embercub', 'oven') - 1.575) < 0.00001);
  assert.equal(treatAvailability(fed, 'embercub').remaining, C.treatCooldown);
  assert.equal(treat(fed, 'embercub'), fed);
});

test('signature dishes unlock at friendship 3 and can only be cooked by their mon', () => {
  const initial = setup();
  assert.equal(dishInfo(initial, 'signature-embercub'), null);
  initial.mons.embercub.friendship = 120;
  initial.mons.mosshell = { ...initial.mons.embercub, friendship: 0 };
  initial.stations.oven.slots = ['mosshell', 'embercub'];
  const recipe = dishInfo(initial, 'signature-embercub');
  assert.equal(recipe.name, 'Embercub’s Ember Bun');
  assert.equal(recipe.price, 9);
  const full = setMenu(setMenu(initial, 'ember-bun', false), 'signature-embercub', true);
  const serving = advance(full, 1000);
  assert.equal(serving.orders[0].dish, 'signature-embercub');
  assert.equal(serving.orders[0].worker, 'embercub');
});

test('night activates at level 7, and night mons and cocoa wait for sunset', () => {
  let cafe = { ...setup(), level: 7, xp: 3200, coins: 8000, nightStart: 0 };
  cafe = buyRoom(cafe, 'lounge');
  cafe = placeDecor(buyDecor(cafe, 'night-garland'), 'lounge', 0, 'night-garland');
  cafe = assign(cafe, 'embercub', 'lounge');
  cafe = setMenu(cafe, 'ember-bun', false);
  assert.equal(isNight(cafe), false);
  assert.equal(untilLightChange(cafe), 600);
  assert.equal(eligibleVisitors(cafe).includes('wickwisp'), false);
  const afternoon = advance(cafe, 599000);
  assert.equal(afternoon.orders.length, 0);
  const nightfall = advance(afternoon, 600000);
  assert.equal(isNight(nightfall), true);
  assert.equal(untilLightChange(nightfall), 300);
  assert.equal(eligibleVisitors(nightfall).includes('wickwisp'), true);
  assert.equal(nightfall.orders[0].dish, 'dream-cocoa');
  assert.equal(isNight(advance(nightfall, 900000)), false);
});

test('a platter consumes both ingredients together', () => {
  let cafe = { ...setup(), level: 7, xp: 3200, coins: 8000, nightStart: 0 };
  cafe = assign(buyRoom(cafe, 'cellar'), 'embercub', 'kitchen');
  cafe = setMenu(cafe, 'boulder-platter', true);
  cafe.pantry.berry = 1;
  const waiting = advance(cafe, 1000);
  assert.equal(waiting.orders[0].worker, null);
  assert.equal(waiting.pantry.berry, 1);
  waiting.pantry.herb = 1;
  const working = advance(waiting, 2000);
  assert.deepEqual(working.pantry, { berry: 0, herb: 0 });
  assert.equal(working.orders[0].worker, 'embercub');
});

test('time away is deterministic, scaled, capped, and pays once', () => {
  const start = placeDecor(setup(), 'ground', 2, C.starterDecor);
  const later = 12 * 60 * 60 * 1000;
  const weekend = catchUp(start, later);
  const capped = C.awayAfter + (C.awayCap - C.awayAfter) * C.awayPace;
  assert.equal(weekend.cafe.elapsed, capped);
  assert.equal(weekend.cafe.clock, later);
  assert.equal(weekend.summary.seconds, C.awayCap);
  assert.equal(weekend.summary.coins, weekend.cafe.coins - start.coins);
  assert.equal(weekend.summary.served, weekend.cafe.records.served);
  assert.ok(weekend.summary.dishes['ember-bun'] > 0);
  assert.equal(weekend.cafe.visitors.length, 1);
  assert.ok(weekend.cafe.elapsed - weekend.cafe.visitors[0].at < C.visitStay);
  assert.deepEqual(catchUp(start, later), weekend);
  assert.deepEqual(catchUp(weekend.cafe, later), { cafe: weekend.cafe, summary: null });
  assert.equal(catchUp(start, 30000).summary, null);
  assert.equal(catchUp(start, 30000).cafe.elapsed, 30);
});

test('an old save keeps rooms, staff, coins, and earned dishes, with a persistent return recap', () => {
  const older = setup();
  delete older.dishesMade;
  delete older.nightStart;
  delete older.grown;
  delete older.mons.embercub.friendship;
  delete older.mons.embercub.lastTreat;
  older.mons.embercub.dishes = 41;
  const { cafe, settings } = migrate({ format: 1, cafe: older, settings: { music: 0 } });
  assert.equal(cafe.mons.embercub.friendship, 41);
  assert.equal(friendshipLevel(cafe.mons.embercub), 2);
  assert.equal(cafe.coins, older.coins);
  assert.deepEqual(cafe.rooms, older.rooms);
  assert.deepEqual(cafe.stations, older.stations);
  assert.equal(settings.music, 0);
  const result = catchUp(cafe, 80 * 1000);
  const extra = catchUp(result.cafe, 150 * 1000);
  const away = combineSummaries(result.summary, extra.summary);
  const restored = migrate(JSON.parse(JSON.stringify({ format: 1, cafe: extra.cafe, away })));
  assert.equal(restored.away.coins, extra.cafe.coins - older.coins);
  assert.deepEqual(restored.away, away);
});
