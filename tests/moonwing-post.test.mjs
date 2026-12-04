import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUTES,
  HZ,
  createFlight,
  step,
  ringY,
  stopX,
  grade,
  routeOpen,
  readRecords,
  finishRecord,
} from '../carts/moonwing-post/code.js';

function fly(route, delay) {
  const f = createFlight(route);
  let held = false;
  while (!f.done) {
    if (f.tick % delay === 0 && f.next < 5) {
      const goal = ringY(f, f.next);
      held = f.y + f.vy * 0.19 > goal;
    }
    step(f, held);
  }
  return f;
}
test('all three routes can be completed with one button at varied reaction intervals', () => {
  const records = readRecords(null);
  for (let r = 0; r < 3; r++) {
    assert.ok(routeOpen(r, records));
    for (const delay of [3, 6, 12, 18, 24]) {
      const flight = fly(r, delay);
      assert.ok(flight.hits >= ROUTES[r].goal, `route ${r} with ${delay} ticks between decisions`);
      if (delay === 3) {
        assert.equal(grade(flight), 'Gold');
        finishRecord(flight, records[r]);
      }
    }
    assert.ok(records[r].hits >= ROUTES[r].goal);
  }
});
test('identical inputs reproduce the flight and an idle courier can finish and retry', () => {
  assert.deepEqual(fly(2, 12), fly(2, 12));
  const f = createFlight(0);
  while (!f.done) step(f, false);
  assert.equal(f.next, 5);
  assert.equal(f.hits, 0);
  assert.equal(grade(f), 'Practice');
  const ticks = f.tick;
  step(f, true);
  assert.equal(f.tick, ticks);
});
test('charged lanterns accept an outside approach and spend charge even on a miss', () => {
  function cross(charge, offset) {
    const f = createFlight(0);
    f.charge = charge;
    f.x = stopX(0, 0) - 0.1;
    f.y = ringY(f, 0) + offset;
    step(f, false);
    return f;
  }
  assert.equal(cross(0, 46).hits, 0);
  const saved = cross(3, 46);
  assert.equal(saved.hits, 1);
  assert.equal(saved.charge, 0);
  assert.equal(cross(3, 75).charge, 0);
  assert.equal(cross(0, 2).perfect, 1);
});
test('a squall breaks the express chain and only hits once', () => {
  const f = createFlight(1),
    c = f.clouds[0];
  f.charge = 3;
  f.x = c.x;
  f.y = c.y;
  step(f, false);
  assert.equal(f.charge, 0);
  assert.equal(f.gust, 35);
  assert.ok(c.used);
  step(f, false);
  assert.equal(f.gust, 34);
});
test('records keep the best run and malformed saves cannot unlock distant routes', () => {
  const records = readRecords([{ score: '300', hits: -2, stamps: NaN }, { hits: 5 }]);
  assert.equal(routeOpen(1, records), false);
  assert.equal(routeOpen(2, records), false);
  const f = fly(0, 3);
  finishRecord(f, records[0]);
  const best = { ...records[0] };
  const empty = createFlight(0);
  finishRecord(empty, records[0]);
  assert.deepEqual(records[0], best);
  empty.done = true;
  finishRecord(empty, records[0]);
  assert.deepEqual(records[0], best);
});
