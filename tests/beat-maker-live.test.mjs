import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCENT, ON, SCALES, blankBeat, decodeShare, encodeShare, setStep, stepEvents, stepSeconds, swingDelay, update,
} from '../carts/beat-maker/code.js';
import { nearestTick, padLayout, recorder } from '../play/beat-maker/live.mjs';

test('pads cover the kit with matched bass and chord roots for every scale', () => {
  for (const scale in SCALES) {
    const pads = padLayout(update(blankBeat(), { scale }));
    assert.equal(pads.length, 16);
    assert.equal(new Set(pads.map(pad => JSON.stringify(pad))).size, 16);
    assert.equal(new Set(pads.map(pad => pad.lane)).size, 10);
    for (let i = 0; i < 4; i++) {
      assert.equal(pads[i].degree, pads[i + 4].degree);
      assert.ok(pads[i].degree < SCALES[scale].steps.length);
    }
  }
});

test('live recording snaps to swung playback across lookahead and loop boundaries', () => {
  for (const length of [16, 32]) {
    const beat = update(blankBeat(), { tempo: 120, swing: 0.5, length });
    const tick = step => ({ step: step % length, time: step * stepSeconds(beat.tempo) + swingDelay(beat, step) });
    assert.equal(nearestTick([tick(0)], tick(1), 0.08).step, 0);
    assert.equal(nearestTick([tick(0), tick(1)], tick(2), 0.19).step, 1);
    assert.equal(nearestTick([tick(length - 1)], tick(length), length / 8 - 0.01).step, 0);
    assert.equal(nearestTick([], tick(0), -0.03).step, 0);
  }
});

test('overdubs preserve accents, replace pitches, survive links and undo whole takes', () => {
  const r = recorder();
  const initial = setStep(update(blankBeat(), { length: 32 }), 'B', 'bass', 31, ACCENT, 0);
  const pads = padLayout(initial);
  assert.equal(r.hit(initial, 'B', 31, pads[5]), initial);
  r.arm(true);
  const bass = r.hit(initial, 'B', 31, pads[5]);
  const layer = r.hit(bass, 'B', 31, pads[1]);
  r.arm(false);
  assert.equal(layer.patterns.B.steps.bass[31], ACCENT);
  assert.equal(layer.patterns.B.notes.bass[31], 3);
  assert.equal(layer.patterns.B.steps.chords[31], ON);
  assert.deepEqual(stepEvents(decodeShare(encodeShare(layer)), 'B', 31), stepEvents(layer, 'B', 31));
  r.arm(true);
  let roll = layer;
  for (const step of [30, 31, 0, 1]) roll = r.hit(roll, 'B', step, pads[8]);
  assert.equal(r.hit(roll, 'B', 0, pads[8]), roll);
  r.arm(false);
  const restored = r.undo(update(roll, { tempo: 113 }));
  assert.deepEqual(restored.patterns, layer.patterns);
  assert.equal(restored.tempo, 113);
  assert.deepEqual(r.undo(restored).patterns, initial.patterns);
  assert.equal(r.canUndo, false);
});

test('empty takes leave undo intact and switching beats clears history', () => {
  const r = recorder();
  const beat = blankBeat();
  r.arm(true);
  const updated = r.hit(beat, 'A', 3, { lane: 'kick' });
  r.arm(false);
  r.arm(true);
  assert.equal(r.hit(updated, 'A', 3, { lane: 'kick' }), updated);
  assert.deepEqual(r.undo(updated), beat);
  r.arm(true);
  r.hit(beat, 'A', 6, { lane: 'tom' });
  r.reset();
  assert.equal(r.recording, false);
  assert.equal(r.undo(updated), updated);
});
