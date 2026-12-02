import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createDominion } from '../carts/clockwork-dominion/code.js';

const book = JSON.parse(readFileSync(new URL('../carts/clockwork-dominion/assets/book.json', import.meta.url)));

function openWorkshop(seed = 7) {
  const game = createDominion(book);
  game.start(seed);
  game.advanceScene(true);
  return game;
}

function advance(game, ticks) {
  for (let tick = 0; tick < ticks; tick++) game.tick();
}

function fromRun(fields) {
  const save = openWorkshop().snapshot();
  Object.assign(save.run, fields);
  return createDominion(book, save);
}

test('touch actions make cogs, open Helpers, buy a tinker, and adjust the price', () => {
  const game = openWorkshop();
  assert.deepEqual(game.tabs(), ['WORKSHOP']);
  for (let tap = 0; tap < 25; tap++) assert(game.hand().ok);
  advance(game, 100);
  assert(game.tabs().includes('HELPERS'));
  assert(game.press('HELPERS', 'Wind up a tinker').ok);
  assert(game.press('WORKSHOP', 'Price per cog', 1).ok);
  advance(game, 21);
  assert.equal(game.snapshot().run.price, 0.26);
  assert.equal(game.snapshot().run.tinkers, 1);
  assert.equal(game.snapshot().run.made, 27);
  assert(game.history().some(entry => entry.includes('I made a cog')));
});

test('save and restore preserve a scene position and deterministic workshop state', () => {
  const game = createDominion(book);
  game.start(53);
  game.advanceScene();
  const restored = createDominion(book, JSON.parse(JSON.stringify(game.snapshot())));
  assert.deepEqual(restored.lookAtScene(), game.lookAtScene());
  assert.equal(game.hand().ok, false);
  game.advanceScene(true);
  restored.advanceScene(true);
  for (const run of [game, restored]) {
    for (let tap = 0; tap < 60; tap++) {
      run.hand();
      advance(run, 3);
    }
    run.press('HELPERS', 'Wind up a tinker');
    advance(run, 200);
  }
  assert.deepEqual(restored.snapshot(), game.snapshot());
});

test('the original transitions switch the touch panels and the meaning of Marco’s hand', () => {
  const workshop = fromRun({
    made: 5e7, insight: 2e5, clev: 500, trust: 40, mind: 1, watch: 1, barrels: 200,
    done: [1 << 27, 0, 0, 0], tinkers: 100,
  });
  advance(workshop, 1);
  assert(workshop.press('INVENT', 'invention-28').ok);
  assert.equal(workshop.lookAtScene().name, 'town');
  workshop.advanceScene(true);
  assert.equal(workshop.examine().hand, 'Wind a spring');
  assert(workshop.tabs().includes('WORLD'));
  assert.equal(workshop.snapshot().run.swarm, 100000);

  const launching = fromRun({
    act: 2, regDone: 4, wound: 1, moth: 1, mind: 1,
    insight: 1e6, barrels: 1000, ingen: 1000, cogs: 1e9, done: [0, 1 << (63 & 31), 0, 0],
  });
  advance(launching, 1);
  assert(launching.press('INVENT', 'invention-65').ok);
  assert.equal(launching.lookAtScene().name, 'launch');
  launching.advanceScene(true);
  assert.equal(launching.examine().hand, 'Launch moths');
  assert(launching.tabs().includes('DESIGN'));
  const before = launching.snapshot().run.moths;
  assert(launching.hand().ok);
  assert(launching.snapshot().run.moths > before);
});

test('both choices persist their ending and unlock gifts for a new cycle', () => {
  for (const choice of [0, 1]) {
    const game = fromRun({ act: 4, time: 14_400, made: 1e22 });
    assert(game.choose(choice));
    const restored = createDominion(book, game.snapshot());
    assert.equal(restored.examine().ending, choice + 1);
    assert.equal(restored.completed().endings, 1 << choice);
    assert.equal(restored.completed().cycles, 1);
    assert.equal(restored.lookAtScene().name, ['dominion', 'stop'][choice]);
    const gift = restored.gifts()[0];
    restored.start(3, gift.id);
    assert.equal(restored.examine().cycle, 1);
    assert.equal(restored.snapshot().run.invs, 1);
    assert.equal(restored.snapshot().run.brassX, 2);
  }
});
