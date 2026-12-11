import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, HZ, adjusted, ghostAt, medal, spinTicks, start, step } from '../carts/snowline/code.js';

function race(id) {
  const g = start(id);
  const line = g.objects.filter((o) => o.kind === 'gate' || o.kind === 'ramp');
  for (let i = 0; i < 120 * HZ && !g.done; ++i) {
    const next = line.find((o) => o.d > g.d);
    const steer = ((next?.x ?? 0) - g.x - g.vx * 0.09) * 0.69;
    step(g, steer, g.air >= spinTicks + 2 && !g.spin && g.pending < 2);
  }
  assert.ok(g.done);
  return g;
}

test('every slope can be ridden through all gates for gold, including ramp doubles', () => {
  for (const [id, course] of COURSES.entries()) {
    const g = race(id);
    assert.equal(g.d, course.length);
    assert.equal(g.gates, g.total);
    assert.equal(g.missed, 0);
    assert.equal(g.spins, 2 * g.objects.filter((o) => o.kind === 'ramp').length);
    assert.equal(medal(id, adjusted(g)), 'Gold');
    const finish = structuredClone(g);
    step(g, 1, true);
    assert.deepEqual(g, finish);
  }
});

test('replays match tick for tick and the ghost interpolates between samples', () => {
  const a = race(1),
    b = race(1);
  assert.deepEqual(a, b);
  assert.deepEqual(
    ghostAt(
      [
        [0, 0, 0],
        [18, -60, 100],
      ],
      3,
    ),
    { d: 0.9, x: -0.3, h: 0.5 },
  );
  assert.equal(ghostAt(a.track, a.tick + 6), null);
  assert.equal(ghostAt(null, 0), null);
});

test('a spin must finish by touchdown and a clean gate keeps the trick reward visible', () => {
  for (const late of [false, true]) {
    const g = start(0);
    g.objects = [{ kind: 'gate', x: 0, d: 14 }];
    step(g, 0, true);
    while (g.air > spinTicks - Number(late)) step(g);
    step(g, 0, true);
    while (g.air) step(g);
    for (let i = 0; i < 8; i++) step(g);
    assert.equal(g.gates, 1);
    assert.equal(g.spins, late ? 0 : 1);
    assert.equal(g.crashes, late ? 1 : 0);
    assert.equal(g.flash.kind, late ? 'hit' : 'trick');
    assert.equal(adjusted(g), g.tick / HZ - (late ? 0 : 0.55));
  }
});

test('jumping clears a rock but cannot skip a missed gate penalty or clear a pine', () => {
  for (const [kind, jump, crashes] of [
    ['rock', true, 0],
    ['rock', false, 1],
    ['pine', true, 1],
  ]) {
    const g = start(0);
    g.objects = [
      { kind: 'gate', d: 3, x: 7 },
      { kind, d: 5, x: 0 },
    ];
    step(g, 0, jump);
    for (let i = 0; i < 40; i++) step(g);
    assert.equal(g.crashes, crashes);
    assert.equal(g.missed, 1);
    assert.equal(adjusted(g), g.tick / HZ + 1.5);
  }
});
