import test from 'node:test';
import assert from 'node:assert/strict';
import { RESET_DELAY, createRound } from '../carts/buzz-in/code.js';

test('only the first buzz counts until the host resets', () => {
  const round = createRound();
  assert.equal(round.buzz('blue', 100), true);
  assert.equal(round.buzz('red', 100), false);
  assert.equal(round.reset(99 + RESET_DELAY), false);
  assert.equal(round.winner(), 'blue');
  assert.equal(round.reset(100 + RESET_DELAY), true);
  assert.equal(round.buzz('red', 5000), true);
  assert.equal(round.winner(), 'red');
});
