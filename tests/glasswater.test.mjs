import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assignmentMet,
  DURATION,
  FILM,
  HZ,
  RECHARGE,
  aim,
  animals,
  cancelAim,
  createDive,
  expose,
  rating,
  siteOpen,
  soundSonar,
  step,
  validNegative,
} from '../carts/glasswater/code.js';

function follow(d, lane, ticks) {
  d.held = true;
  for (let i = 0; i < ticks; i++) {
    const a = animals(d)[lane];
    aim(d, a.x, a.y);
    step(d);
  }
  return expose(d);
}

test('each survey can be completed on one roll across varied starting conditions', () => {
  for (let seed = 0; seed < 100; seed++) {
    const album = [];
    for (let site = 0; site < 3; site++) {
      assert.ok(siteOpen(site, album));
      const d = createDive(site, seed);
      assert.ok(soundSonar(d));
      for (let lane = 0; lane < 2; lane++) {
        const shot = follow(d, lane, HZ * 2);
        assert.ok(validNegative(shot, site * 2 + lane));
        assert.ok(shot.score >= 65);
        assert.deepEqual(animals(shot), animals(d));
        album[shot.id] = shot;
      }
    }
  }
});

test('empty plates use film, pointer cancellation does not and time ends the dive', () => {
  const d = createDive(0, 4);
  d.held = true;
  step(d);
  cancelAim(d);
  assert.equal(expose(d), null);
  for (let i = 0; i < FILM; i++) {
    d.held = true;
    aim(d, 0, 0);
    step(d);
    assert.equal(expose(d).id, -1);
  }
  assert.ok(d.done);
  assert.equal(d.film, 0);
  assert.equal(expose(d), null);
  const timed = createDive(0, 4);
  for (let i = 0; i < DURATION + 10; i++) step(timed);
  assert.ok(timed.done);
  assert.equal(timed.tick, DURATION);
});

test('the Atlas whale answers sonar, poses, and returns to the dark', () => {
  const d = createDive(2, 3);
  assert.equal(animals(d)[1].visibility, 0);
  assert.ok(soundSonar(d));
  assert.equal(soundSonar(d), false);
  step(d);
  const shot = follow(d, 1, HZ * 3);
  assert.equal(shot.id, 5);
  assert.ok(shot.pose);
  assert.equal(rating(shot.score), 3);
  while (d.tick < RECHARGE - 1) step(d);
  assert.equal(soundSonar(d), false);
  step(d);
  assert.ok(soundSonar(d));
  for (let i = 0; i < 16 * HZ; i++) step(d);
  assert.equal(animals(d)[1].visibility, 0);
});

test('progress needs both species and a valid negative identifies its site and composition', () => {
  const d = createDive(0, 1),
    album = [follow(d, 0, HZ)];
  assert.equal(siteOpen(1, album), false);
  album.push(follow(d, 1, HZ));
  assert.equal(siteOpen(1, album), true);
  assert.equal(siteOpen(2, album), false);
  assert.equal(validNegative({ ...album[0], x: Infinity }, 0), false);
  assert.equal(validNegative({ ...album[0], site: 2 }, 0), false);
  assert.equal(rating(64), 1);
  assert.equal(rating(65), 2);
  assert.equal(rating(88), 3);
});

test('one-dive assignments can be earned with the camera and distinguish repeat calls and wasted film', () => {
  const garden = createDive(0, 31);
  follow(garden, 0, HZ);
  follow(garden, 1, HZ);
  assert.ok(assignmentMet(garden));
  soundSonar(garden);
  assert.equal(assignmentMet(garden), false);
  const cloister = createDive(1, 31);
  soundSonar(cloister);
  follow(cloister, 0, HZ);
  follow(cloister, 1, HZ);
  assert.ok(assignmentMet(cloister));
  cloister.shots[1].ping -= RECHARGE;
  assert.equal(assignmentMet(cloister), false);
  const trench = createDive(2, 31);
  soundSonar(trench);
  follow(trench, 1, HZ * 3);
  assert.ok(assignmentMet(trench));
  trench.shots.unshift({ id: -1 }, { id: -1 });
  assert.equal(assignmentMet(trench), false);
});
