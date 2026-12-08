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
  capacity,
  star,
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
  assert.deepEqual(g.bag, [4, 0, 0]);
  assert.equal(guide(g).action, 'surface');
  Object.assign(g, ROPE);
  interact(g);
  Object.assign(g, TANKS[0]);
  step(g);
  assert.deepEqual(g.stock, [4, 0, 0]);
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
  g.stock = [3, 3, 3];
  let awards = 0;
  for (let i = 0; i < 1250; i++) awards += step(g).filter((e) => e.kind === 'star').length;
  assert.equal(awards, 1);
  assert.equal(star(g), true);
});
