import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  loadGame,
  guide,
  interact,
  step,
  fishList,
  fishAt,
  upgrade,
  hire,
  porterPosition,
  capacity,
  star,
  KELP_DOCK,
  BOARD,
  request,
  ready,
  DOCK,
  TILL,
  TANKS,
  ROPE,
} from '../carts/sunbeam-aquarium/code.js';

test('a basket of reef fish funds a new exhibit through actual visitor sales', () => {
  const g = createGame();
  Object.assign(g, DOCK);
  interact(g);
  assert.equal(g.zone, 'reef');
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 17; j++) {
      Object.assign(g, { x: fishAt(g, i).x, z: fishAt(g, i).z });
      step(g);
    }
  }
  assert.deepEqual(g.bag, [4, 0, 0, 0, 0]);
  assert.equal(guide(g).action, 'surface');
  Object.assign(g, ROPE);
  interact(g);
  Object.assign(g, TANKS[0]);
  step(g);
  assert.deepEqual(g.stock, [4, 0, 0, 0, 0]);
  for (let i = 0; i < 550; i++) step(g);
  assert.equal(g.till, 32);
  assert.equal(g.cash, 0);
  Object.assign(g, TILL);
  step(g);
  assert.equal(g.cash, 32);
  Object.assign(g, TANKS[1]);
  assert.equal(interact(g).kind, 'open');
  assert.equal(g.exhibits, 2);
  assert.equal(g.cash, 4);
  assert.equal(fishList(g).length, 12);
});

test('restoring a customer before or after payment preserves stock and proceeds', () => {
  for (const ticks of [30, 75]) {
    const initial = createGame();
    initial.stock[0] = 3;
    for (let i = 0; i < ticks; i++) step(initial);
    const resumed = loadGame(JSON.parse(JSON.stringify(initial)));
    for (let i = 0; i < 460; i++) {
      step(initial);
      step(resumed);
    }
    assert.deepEqual(resumed, initial);
    assert.equal(resumed.till, 24);
  }
});
test('expansions and basket upgrades charge once and unlock the ray shoal and star', () => {
  const g = createGame();
  Object.assign(g, TANKS[1]);
  assert.equal(interact(g).kind, 'hint');
  assert.equal(g.exhibits, 1);
  assert.equal(upgrade(g), null);
  g.cash = 166;
  interact(g);
  Object.assign(g, TANKS[2]);
  interact(g);
  assert.equal(fishList(g).length, 18);
  upgrade(g);
  upgrade(g);
  assert.equal(capacity(g), 8);
  assert.equal(g.cash, 0);
  g.stock = [3, 3, 3, 0, 0];
  let awards = 0;
  for (let i = 0; i < 1250; i++) awards += step(g).filter((e) => e.kind === 'star').length;
  assert.equal(awards, 1);
  assert.equal(star(g), true);
});

test('a first-release save keeps its active customer, catch, cash, and earned star', () => {
  const save = {
    ...createGame(),
    version: 1,
    bag: [0, 1, 0],
    stock: [1, 0, 2],
    sold: [3, 3, 3],
    fishReady: Array(18).fill(60),
    tick: 40,
    till: 22,
    cash: 128,
    exhibits: 3,
    basket: 1,
    visitor: { type: 0, look: 0, paid: false, start: 20 },
  };
  delete save.orders;
  delete save.tracking;
  const g = loadGame(save);
  assert.equal(g.version, 2);
  assert.equal(star(g), true);
  assert.deepEqual(g.bag, [0, 1, 0, 0, 0]);
  assert.deepEqual(g.visitor, save.visitor);
  assert.deepEqual(g.fishReady, [...save.fishReady, ...Array(12).fill(0)]);
  assert.equal(g.cash, 128);
  assert.equal(g.till, 22);
  assert.equal(g.stock[2], 2);
  assert.equal(g.basket, 1);
});

test('star unlocks east pier and seahorses wait for a still net', () => {
  const g = createGame();
  g.exhibits = 3;
  Object.assign(g, TANKS[3]);
  assert.equal(interact(g), null);
  g.sold = [3, 3, 3, 0, 0];
  assert.equal(interact(g).kind, 'open');
  assert.equal(g.cash, 0);
  Object.assign(g, KELP_DOCK);
  interact(g);
  assert.equal(g.zone, 'kelp');
  assert.deepEqual([...new Set(fishList(g).map((f) => f.type))], [3]);
  for (let i = 0; i < 40; i++) {
    const f = fishAt(g, 18);
    g.x = f.x;
    g.z = f.z;
    step(g, { x: 0.2 });
  }
  assert.equal(g.bag[3], 0);
  for (let i = 0; i < 25; i++) step(g);
  assert.equal(g.bag[3], 1);
  Object.assign(g, ROPE);
  interact(g);
  assert.equal(g.x, KELP_DOCK.x);
  Object.assign(g, TANKS[4]);
  assert.equal(interact(g).kind, 'hint');
  g.cash = 120;
  interact(g);
  assert.equal(g.cash, 0);
  Object.assign(g, KELP_DOCK);
  interact(g);
  assert.deepEqual([...new Set(fishList(g).map((f) => f.type))], [3, 4]);
  Object.assign(g, ROPE);
  interact(g);
  Object.assign(g, DOCK);
  interact(g);
  assert.deepEqual([...new Set(fishList(g).map((f) => f.type))], [0, 1, 2]);
});

test('field orders reserve only the requested catch and pay once across a reload', () => {
  let g = createGame();
  Object.assign(g, { sold: [3, 3, 3, 1, 1], exhibits: 5, tracking: true, bag: [0, 0, 0, 2, 0] });
  Object.assign(g, TANKS[3]);
  step(g);
  assert.equal(g.bag[3], 1);
  assert.equal(g.stock[3], 1);
  Object.assign(g, BOARD);
  assert.equal(interact(g).kind, 'hint');
  assert.equal(g.orders, 0);
  g.bag[4] = 1;
  g = loadGame(JSON.parse(JSON.stringify(g)));
  assert.equal(ready(g), true);
  assert.equal(guide(g).action, 'deliver');
  assert.equal(interact(g).kind, 'star');
  assert.equal(g.cash, 100);
  assert.equal(g.orders, 1);
  assert.deepEqual(g.bag, [0, 0, 0, 0, 0]);
  assert.equal(g.tracking, false);
  assert.equal(interact(g).kind, 'hint');
  g.tracking = true;
  assert.equal(guide(g).action, 'dive');
  g.bag[2] = 1;
  assert.equal(guide(g).action, 'kelpDive');
  assert.equal(request(g).title, 'Camouflage survey');
});

test('a pre-crew aquarium retains its funds and each hire can be paid for only once', () => {
  const old = createGame();
  delete old.crew;
  old.cash = 32;
  old.till = 19;
  const g = loadGame(old);
  assert.equal(hire(g, 'porter'), null);
  assert.equal(g.cash, 32);
  assert.equal(hire(g, 'cashier').kind, 'open');
  assert.equal(g.cash, 0);
  assert.equal(g.till, 19);
  g.cash = 96;
  assert.equal(hire(g, 'cashier'), null);
  assert.equal(g.cash, 96);
  assert.equal(hire(g, 'porter').kind, 'open');
  assert.equal(g.cash, 32);
  assert.deepEqual(loadGame(JSON.parse(JSON.stringify(g))).crew, g.crew);
});

test('the cashier and keeper cannot bank the same coins even on a shared collection tick', () => {
  const g = createGame();
  g.cash = 32;
  hire(g, 'cashier');
  g.till = 40;
  g.zone = 'reef';
  g.x = 7;
  for (let i = 0; i < 239; i++) step(g);
  assert.equal(g.cash, 0);
  assert.equal(g.till, 40);
  step(g);
  assert.equal(g.cash, 40);
  assert.equal(g.till, 0);
  assert.equal(g.crew.banked, 40);
  g.zone = 'pier';
  Object.assign(g, TILL);
  g.tick = 479;
  g.till = 16;
  step(g);
  assert.equal(g.cash, 56);
  assert.equal(g.crew.banked, 40);
  assert.equal(g.till, 0);
});

test('deckhand reserves tracked fish and resumes the exact delivery from a saved cart', () => {
  const g = createGame();
  Object.assign(g, {
    zone: 'kelp',
    exhibits: 5,
    basket: 3,
    bag: [0, 0, 0, 5, 2],
    tracking: true,
    cash: 64,
    sold: [3, 3, 3, 0, 0],
    ...ROPE,
  });
  hire(g, 'porter');
  interact(g);
  assert.deepEqual(g.bag, [0, 0, 0, 1, 1]);
  assert.equal(ready(g), true);
  assert.deepEqual(g.crew.crates[1], [0, 0, 0, 4, 1]);
  step(g);
  assert.equal(g.crew.trip.dock, 1);
  assert.equal(g.crew.trip.count, 3);
  g.crew.autoUnload = false;
  while (g.tick <= g.crew.trip.pickup) step(g);
  assert.equal(porterPosition(g).load, 3);
  const restored = loadGame(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(porterPosition(restored), porterPosition(g));
  for (let i = 0; i < 950; i++) {
    step(g);
    step(restored);
  }
  assert.deepEqual(g, restored);
  assert.equal(g.crew.stocked, 5);
  assert.equal(g.crew.trip, null);
  assert.equal(g.stock[3] + g.sold[3], 4);
  assert.equal(g.stock[4] + g.sold[4], 1);
  g.zone = 'reef';
  Object.assign(g, ROPE);
  g.bag[0] = 2;
  interact(g);
  assert.equal(g.bag[0], 2);
  assert.equal(g.crew.crates[0][0], 0);
});

test('a west dock catch makes its way to visitors and the wallet during the next dive', () => {
  const g = createGame();
  g.cash = 96;
  hire(g, 'cashier');
  hire(g, 'porter');
  Object.assign(g, { zone: 'reef', ...ROPE });
  g.bag[0] = 4;
  interact(g);
  assert.equal(g.bag[0], 0);
  assert.equal(g.crew.crates[0][0], 4);
  interact(g);
  assert.equal(g.zone, 'reef');
  for (let i = 0; i < 1300; i++) step(g);
  assert.equal(g.crew.stocked, 4);
  assert.equal(g.sold[0], 4);
  assert.equal(g.cash, 32);
  assert.equal(g.till, 0);
  assert.equal(g.crew.banked, 32);
});
