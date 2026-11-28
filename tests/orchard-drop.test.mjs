import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CHERRY_BOMB_TIER, CHERRY_FUSE_MERGES, CHERRY_SONG_TICKS, CRATE, DROP_Y, FRUIT, HEIGHT, WIDTH,
  createCart, fruitBounds, fruitContact, fruitPath, fruitType,
} from '../carts/orchard-drop/code.js';
import { DRAW_STRIDE, PICTURE_INDEX } from '../src/draw-list.mjs';
import { createRuntime } from '../src/runtime.mjs';

const screen = { w: WIDTH * 2, h: HEIGHT * 2, scale: 2, dpr: 1, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
const pictures = [
  { path: 'assets/crate.webp', width: WIDTH * 2, height: HEIGHT * 2 },
  ...FRUIT.map(({ pixels }, tier) => ({ path: fruitPath(tier), width: pixels, height: pixels })),
  { path: fruitPath(CHERRY_BOMB_TIER), width: fruitType(CHERRY_BOMB_TIER).pixels,
    height: fruitType(CHERRY_BOMB_TIER).pixels },
];
const make = (seed = 8) => createRuntime(createCart, screen, [], pictures, { seed });
const touch = (phase, x, id = 1) => ({ phase, x: x * 2, y: 200, id });
const frame = (...touches) => ({ now: 0, touches });
const drop = x => frame(touch('down', x), touch('up', x));

function advance(game, count) {
  for (let i = 0; i < count; i++) game.tick(frame());
}

const onFloor = (tier, x) => ({ tier, x, y: CRATE.floor - fruitBounds(tier).bottom });

test('dragging clamps the drop and only the owning pointer can release it', () => {
  const game = make();
  const initial = game.state();
  assert.equal(initial.current, 0);
  game.tick(frame(touch('down', 120), touch('down', 300, 2), touch('up', 300, 2)));
  assert.equal(game.state().dropped, 0);
  game.tick(frame(touch('move', 40), touch('up', -30)));
  const after = game.state();
  assert.equal(after.dropped, 1);
  assert.equal(after.current, initial.next);
  assert.equal(after.bodies[0].tier, initial.current);
  assert.ok(Math.abs(after.bodies[0].x - (CRATE.left - fruitBounds(0).left)) < .3);
  assert.ok(after.bodies[0].y > DROP_Y);
  game.tick(drop(150));
  assert.equal(game.state().dropped, 1);
});

test('matching fruit merge on contact and score once', () => {
  const game = make();
  game.tick(drop(180));
  advance(game, 105);
  const blueberry = game.state().bodies[0];
  assert.equal(blueberry.y, CRATE.floor - fruitBounds(0, blueberry.angle).bottom);
  assert.equal(game.state().score, 0);

  game.tick(drop(180));
  advance(game, 105);
  const after = game.state();
  assert.equal(after.bodies.length, 1);
  assert.equal(after.bodies[0].tier, 1);
  assert.equal(FRUIT[1].name, 'Strawberry');
  assert.equal(after.bodies[0].y, CRATE.floor - fruitBounds(1, after.bodies[0].angle).bottom);
  assert.equal(after.score, 3);
  assert.equal(after.largest, 1);
});

test('bonus cherries have a minimum gap and preserve the regular draw order', () => {
  function draws(game, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      const { current, dropped } = game.state();
      game.tick(drop(40 + current % 6 * 53));
      assert.equal(game.state().dropped, dropped + 1);
      drawn.push(current);
      advance(game, 27);
    }
    return drawn;
  }

  const bombs = createRuntime(createCart, screen, [], pictures, { seed: 8, cherryBombs: true });
  const withBombs = draws(bombs, 53);
  const gaps = [];
  let previous = -1;
  for (const [index, tier] of withBombs.entries()) {
    if (tier !== CHERRY_BOMB_TIER) continue;
    gaps.push(index - previous - 1);
    previous = index;
  }
  assert.ok(gaps.length >= 3);
  assert.ok(gaps[0] >= 8 && gaps[0] <= 12);
  assert.ok(gaps.slice(1).every(gap => gap >= 14 && gap <= 18));
  const regular = withBombs.filter(tier => tier !== CHERRY_BOMB_TIER);
  assert.deepEqual(regular, draws(make(), regular.length));
});

test('bonus cherries stay outside the merge ladder', () => {
  assert.ok(!FRUIT.some(({ name }) => name === fruitType(CHERRY_BOMB_TIER).name));

  const piled = createRuntime(api => createCart(api, [
    onFloor(CHERRY_BOMB_TIER, 155), onFloor(CHERRY_BOMB_TIER, 175),
  ]), screen, [], pictures, { cherryBombs: true });
  advance(piled, 1);
  assert.equal(piled.state().bodies.length, 2);
  assert.equal(piled.state().mergeCount, 0);
});

test('the banana contacts fruit around its curve and leaves its hollow open', () => {
  const banana = FRUIT.findIndex(fruit => fruit.name === 'Banana');
  const coconut = FRUIT.findIndex(fruit => fruit.name === 'Coconut');
  assert.equal(FRUIT[banana - 1].name, 'Orange');
  assert.equal(FRUIT[banana + 1].name, 'Apple');
  assert.ok(FRUIT[banana - 1].radius < FRUIT[banana].radius);
  assert.ok(FRUIT[banana].radius < FRUIT[banana + 1].radius);
  assert.equal(FRUIT[coconut + 1].name, 'Golden pear');
  assert.equal(fruitContact(banana, 0, 0, -18), null);
  assert.ok(fruitContact(banana, 0, 0, 20)?.depth > 0);
  assert.ok(fruitContact(banana, 0, 0, -20, Math.PI)?.depth > 0);
  assert.equal(fruitContact(banana, 0, 0, 23, Math.PI), null);

  const pear = coconut + 1;
  assert.equal(fruitContact(pear, 0, 37, -36), null);
  const contact = fruitContact(pear, 0, 38, 28);
  assert.ok(contact?.depth > 0);
  const separated = fruitContact(pear, 0, 38 + contact.nx * (contact.depth + .01),
    28 + contact.ny * (contact.depth + .01));
  assert.equal(separated, null);
});

test('higher-resolution sprites still draw at the fruit collision sizes', () => {
  const game = make();
  for (let i = 0; i < 70 && game.state().largest < 7; i++) {
    game.tick(drop(180));
    advance(game, 54);
  }

  const { bodies } = game.state();
  assert.ok(bodies.some(body => body.tier >= 7));
  advance(game, 20);
  const draw = game.draw(0);
  const sprites = [];
  for (let i = 0; i < draw.length; i += DRAW_STRIDE) {
    if (draw[i + PICTURE_INDEX] >= 2) sprites.push(draw.subarray(i, i + DRAW_STRIDE));
  }
  const settled = game.state().bodies;
  const bodySprites = sprites.slice(-settled.length);
  for (const [index, body] of settled.entries()) {
    const [x, y, width, height, , , , , , angle] = bodySprites[index];
    const age = game.state().tick - body.born;
    const pulse = age < 12 ? 1 + .13 * Math.sin(age / 12 * Math.PI) : 1;
    const diameter = body.radius * pulse * 2 * screen.w / WIDTH;
    assert.ok(width >= diameter && width < diameter + 2);
    assert.equal(height, width);
    const cx = x + (width * Math.cos(angle) - height * Math.sin(angle)) / 2;
    const cy = y + (width * Math.sin(angle) + height * Math.cos(angle)) / 2;
    assert.ok(Math.abs(cx - body.x * screen.w / WIDTH) < .001);
    assert.ok(Math.abs(cy - body.y * screen.w / WIDTH) < .001);
  }
});

test('canceled, paused, and resized touches do not drop fruit', () => {
  const game = make();
  game.tick(frame(touch('down', 110), touch('cancel', 120)));
  game.tick(frame(touch('up', 120)));
  for (const lifecycle of ['pause', 'resize']) {
    game.tick(frame(touch('down', 200)));
    game.tick({ ...frame(), lifecycle, screen });
    game.tick(frame(touch('up', 250)));
  }
  assert.equal(game.state().dropped, 0);
  assert.equal(game.state().pointer, null);
});

test('an off-center hit transfers spin into the banana', () => {
  const banana = FRUIT.findIndex(fruit => fruit.name === 'Banana');
  const y = CRATE.floor - fruitBounds(banana).bottom;
  const makeCollision = x => createRuntime(api => createCart(api, [
    { tier: banana, x: 180, y },
    { tier: 5, x, y: y - 65, vy: 10 },
  ]), screen, [], pictures, { seed: 8 });
  const left = makeCollision(152);
  const right = makeCollision(212);
  advance(left, 8);
  advance(right, 8);
  const leftAngle = left.state().bodies[0].angle;
  const rightAngle = right.state().bodies[0].angle;
  assert.ok(Math.abs(leftAngle) > .05);
  assert.ok(Math.abs(rightAngle) > .05);
  assert.ok(leftAngle * rightAngle < 0);
});

test('two watermelons clear together and trigger one juicy harvest', () => {
  const tier = FRUIT.length - 1;
  const game = createRuntime(api => createCart(api, [
    { tier, x: 120, y: 370 },
    { tier, x: 238, y: 370 },
  ]), screen, [], pictures);
  game.tick(frame());
  const { bodies, harvestCount, bursts, score, cue, status } = game.state();
  assert.equal(bodies.length, 0);
  assert.equal(harvestCount, 1);
  assert.equal(bursts[0].cleared, true);
  assert.equal(score, 100);
  assert.equal(cue.name, 'harvest');
  assert.match(status, /^JUICY!!/);
  advance(game, 60);
  assert.equal(game.state().harvestCount, 1);
});

test('making a watermelon does not trigger the juicy harvest', () => {
  const pear = FRUIT.length - 2;
  const game = createRuntime(api => createCart(api, [
    onFloor(pear, 130), onFloor(pear, 210),
  ]), screen, [], pictures);
  game.tick(frame());
  const { bodies, bursts, cue, harvestCount } = game.state();
  assert.equal(bodies[0].tier, FRUIT.length - 1);
  assert.equal(bursts[0].cleared, false);
  assert.equal(cue.name, 'merge');
  assert.equal(harvestCount, 0);
});

test('the fruit salad callout triggers once when a chain reaches four merges', () => {
  const pairs = Array.from({ length: 6 }, (_, index) => {
    const x = 35 + index * 53;
    return [{ tier: 0, x, y: 330 }, { tier: 0, x: x + 7, y: 330 }];
  });
  for (const merges of [3, 4, 6]) {
    const pile = pairs.slice(0, merges).flat();
    const game = createRuntime(api => createCart(api, pile), screen, [], pictures);
    advance(game, 1);
    assert.equal(game.state().chain, merges);
    assert.equal(game.state().fruitSaladCount, merges >= 4 ? 1 : 0);
    advance(game, 1);
    assert.equal(game.state().fruitSaladCount, merges >= 4 ? 1 : 0);
  }
});

test('only the floor arms cherries, and every natural link in a chain counts', () => {
  const stand = onFloor(5, 180);
  const nearby = onFloor(CHERRY_BOMB_TIER, 255);
  const pile = [
    onFloor(CHERRY_BOMB_TIER, 319), { ...nearby, y: nearby.y - 3 },
    { tier: CHERRY_BOMB_TIER, x: stand.x,
      y: stand.y + fruitBounds(5).top - fruitBounds(CHERRY_BOMB_TIER).bottom + 1 }, stand,
    { tier: 0, x: 64, y: 370 }, { tier: 0, x: 75, y: 370 },
    { tier: 1, x: 90, y: 370 }, { tier: 2, x: 108, y: 370 },
  ];
  const makePile = cherryBombs => createRuntime(api => createCart(api, pile),
    screen, [], pictures, { seed: 8, cherryBombs });
  const game = makePile(true);
  const replay = makePile(true);
  const off = makePile(false);
  for (const cart of [game, replay, off]) advance(cart, 1);
  const { bodies, dropped, mergeCount, bursts } = game.state();
  assert.equal(dropped, 0);
  assert.equal(mergeCount, 3);
  assert.deepEqual(bursts.map(burst => burst.chain), [1, 2, 3]);
  assert.equal(bodies.find(body => body.tier === CHERRY_BOMB_TIER && Math.abs(body.x - 180) < 3).landed, true);
  assert.ok(bodies.every(body => !body.bombId || body.tier === CHERRY_BOMB_TIER));
  assert.deepEqual(bodies.filter(body => body.bombId).map(body => body.armedAt), [0]);
  assert.equal(off.state().bodies.some(body => body.bombId), false);
  for (const cart of [game, replay, off]) advance(cart, 12);
  assert.deepEqual(game.state(), replay.state());
  assert.deepEqual(game.state().bodies.filter(body => body.bombId).map(body => body.armedAt), [0, 3]);
  assert.equal(off.state().bodies.some(body => body.bombId), false);
});

test('the fiftieth merge starts the song and only directly touching fruit burst afterward', () => {
  const watermelon = FRUIT.length - 1;
  const bomb = onFloor(CHERRY_BOMB_TIER, 321);
  const touching = { tier: 0, x: 329, y: bomb.y + fruitBounds(CHERRY_BOMB_TIER).top - fruitBounds(0).bottom + 4 };
  const pile = [
    bomb, touching, onFloor(10, 195), { tier: CHERRY_BOMB_TIER, x: 251, y: 330 },
    // The first 49 pairs clear at once. The falling pair collides two ticks later.
    ...Array.from({ length: 2 * (CHERRY_FUSE_MERGES - 1) },
      (_, index) => ({ tier: watermelon, x: 78 + index % 2 * 5, y: 360 })),
    { tier: watermelon, x: 78, y: 0 }, { tier: watermelon, x: 78, y: -142, vy: 9 },
  ];
  const game = createRuntime(api => createCart(api, pile), screen, [], pictures, { seed: 8, cherryBombs: true });
  advance(game, 2);
  assert.equal(game.state().mergeCount, CHERRY_FUSE_MERGES - 1);
  assert.equal(game.state().bodies.find(body => body.bombId === 1).explodeAt, undefined);
  advance(game, 1);
  const scheduled = game.state().tick;
  assert.equal(game.state().mergeCount, CHERRY_FUSE_MERGES);
  assert.equal(game.state().bodies.find(body => body.bombId === 1).explodeAt, scheduled + CHERRY_SONG_TICKS);
  advance(game, CHERRY_SONG_TICKS - 1);
  const beforeBlast = game.state();
  assert.equal(beforeBlast.lastBlast, null);
  const cherry = beforeBlast.bodies.find(body => body.bombId === 1);
  const touched = beforeBlast.bodies.filter(body => body !== cherry &&
    fruitContact(cherry.tier, body.tier, body.x - cherry.x, body.y - cherry.y, cherry.angle, body.angle));
  assert.deepEqual(touched.map(body => body.tier), [0]);
  advance(game, 1);
  const state = game.state();
  assert.equal(state.lastBlast, scheduled + CHERRY_SONG_TICKS);
  assert.equal(state.bodies.length, beforeBlast.bodies.length - 2);
  assert.ok(!state.bodies.some(body => body.bombId === 1));
  assert.ok(!state.bodies.some(body => body.tier === touched[0].tier && Math.abs(body.x - touched[0].x) < 12));
  assert.ok(state.bodies.some(body => body.tier === 10), 'the nearby pear survives');
  assert.ok(state.bodies.some(body => body.bombId > 1 && !body.explodeAt), 'other timers keep running');
  assert.equal(state.mergeCount, beforeBlast.mergeCount);
  assert.equal(state.harvestCount, beforeBlast.harvestCount);
});

test('a heavy merge gives nearby lighter fruit a stronger shove', () => {
  const game = make(1);
  for (let attempt = 0; attempt < 80; attempt++) {
    for (const sample of [drop(180), ...Array.from({ length: 22 }, () => frame())]) {
      const before = game.state();
      game.tick(sample);
      const after = game.state();
      const merge = after.bursts.at(-1);
      if (merge?.start !== after.tick || merge.tier < 7) continue;
      for (const body of after.bodies) {
        if (body.radius >= merge.radius || body.born === after.tick) continue;
        const candidates = before.bodies.filter(previous => previous.tier === body.tier &&
          Math.hypot(previous.x - body.x, previous.y - body.y) < 10);
        if (candidates.length !== 1) continue;
        const dx = body.x - merge.x;
        const dy = body.y - merge.y;
        const distance = Math.hypot(dx, dy);
        if (distance === 0 || distance > merge.radius + body.radius + 10) continue;
        const previous = candidates[0];
        const outwardKick = ((body.vx - previous.vx) * dx + (body.vy - previous.vy) * dy) / distance;
        if (outwardKick > 2) return;
      }
    }
  }
  assert.fail('Expected a large merge to push a neighboring lighter fruit outward');
});

test('the same inputs replay chain scores and overflow independent of drawing', () => {
  const game = make();
  const replay = make();
  let attempts = 0;
  let chained = false;
  let before = game.state();

  while (!before.lost && attempts < 320) {
    const samples = [drop(30), ...Array.from({ length: 22 }, () => frame())];
    for (const sample of samples) {
      if (before.tick % 11 === 0) {
        assert.ok(game.draw(.5).length > 0);
        assert.deepEqual(game.state(), before);
      }
      game.tick(sample);
      replay.tick(sample);
      const after = game.state();
      assert.deepEqual(after, replay.state());
      chained ||= after.bursts.some(burst => burst.chain > 1 && burst.points > 3);
      if (after.lost) {
        assert.equal(before.danger, 89);
        assert.equal(after.danger, 90);
        before = after;
        break;
      }
      before = after;
    }
    attempts++;
  }
  const end = game.state();
  assert.ok(chained);
  assert.ok(end.largest >= FRUIT.findIndex(fruit => fruit.name === 'Coconut'));
  assert.ok(end.lost);
  game.tick(drop(180));
  assert.deepEqual(game.state(), end);
});
