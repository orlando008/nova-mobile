import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KITS, LANE_IDS, STARTERS, TEMPO, beatEmpty, blankBeat, chordPitches, decodeShare, degreePitch, encodeMidi,
  encodeShare, encodeWav, exportSeconds, fileName, finishMix, peak, randomBeat, readBeat, setStep, starterBeat,
  stepEvents, stepSeconds, synthesize, timeline, toggleStep, update,
} from '../carts/beat-maker/code.js';

test('readBeat turns anything into a complete, valid beat', () => {
  for (const raw of [null, 7, 'beat', [], { tempo: 9999, swing: -1, kit: 'nope', length: 99, song: ['Z', 'B'] }]) {
    const beat = readBeat(raw);
    assert.ok(beat.tempo >= TEMPO.min && beat.tempo <= TEMPO.max);
    assert.ok(KITS.some(kit => kit.id === beat.kit));
    assert.ok([16, 32].includes(beat.length));
    assert.ok(beat.song.length >= 1);
    for (const id of LANE_IDS) assert.equal(beat.patterns.A.steps[id].length, 32);
    assert.deepEqual(readBeat(beat), beat);
  }
  assert.deepEqual(readBeat({ song: ['Z', 'B'] }).song, ['B']);
  assert.equal(readBeat({ tempo: 9999 }).tempo, TEMPO.max);
});

test('every starter is a valid, non-empty beat', () => {
  assert.ok(STARTERS.length >= 8);
  for (const { id } of STARTERS) {
    const beat = starterBeat(id);
    assert.deepEqual(readBeat(beat), beat, id);
    assert.ok(!beatEmpty(beat), id);
  }
  assert.ok(beatEmpty(blankBeat('trap')));
});

test('editing is immutable and toggling a step twice restores it', () => {
  const beat = blankBeat();
  const on = toggleStep(beat, 'A', 'kick', 4);
  assert.equal(beat.patterns.A.steps.kick[4], 0);
  assert.ok(on.patterns.A.steps.kick[4] > 0);
  assert.deepEqual(toggleStep(on, 'A', 'kick', 4), beat);
});

test('the timeline places steps in time, with swing on the off sixteenths', () => {
  let beat = update(blankBeat(), { tempo: 120, swing: 0.25 });
  for (const step of [0, 1, 4]) beat = setStep(beat, 'A', 'hat', step, 2);
  const { events, duration, bars } = timeline(beat, { repeats: 2 });
  const step = stepSeconds(120);
  assert.equal(step, 0.125);
  assert.deepEqual(events.map(event => event.time), [0, step * 1.25, step * 4, step * 16, step * 17.25, step * 20]);
  assert.equal(duration, 32 * step);
  assert.equal(bars, 2);
  assert.equal(exportSeconds(beat, { mode: 'pattern', pattern: 'A', repeats: 2 }), duration);
});

test('bass notes hold until the next note, and chords are triads', () => {
  let beat = update(blankBeat(), { tempo: 120 });
  beat = setStep(beat, 'A', 'bass', 0, 2, 0);
  beat = setStep(beat, 'A', 'bass', 3, 2, 4);
  const [first] = stepEvents(beat, 'A', 0);
  assert.equal(first.lane, 'bass');
  assert.ok(Math.abs(first.dur - (3 * 0.125 - 0.01)) < 1e-9);
  assert.deepEqual(first.pitches, [degreePitch(beat, 'bass', 0)]);
  // The last note wraps around to the first, capped at half a bar.
  assert.ok(Math.abs(stepEvents(beat, 'A', 3)[0].dur - (8 * 0.125 - 0.01)) < 1e-9);
  for (let degree = 0; degree < 7; degree++) assert.equal(chordPitches(beat, degree).length, 3);
});

test('WAV files have a correct 16-bit stereo header', () => {
  const left = new Float32Array([0, 0.5, -1, 1]);
  const bytes = encodeWav([left, left], 44100);
  const view = new DataView(bytes.buffer);
  const text = (offset, length) => String.fromCharCode(...bytes.slice(offset, offset + length));
  assert.equal(text(0, 4), 'RIFF');
  assert.equal(text(8, 8), 'WAVEfmt ');
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), 44100);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 16);
  assert.equal(bytes.length, 44 + 16);
  assert.equal(view.getInt16(44 + 8, true), -32768);
  assert.equal(view.getInt16(44 + 12, true), 32767);
});

test('MIDI files are well formed and start with the tempo', () => {
  const beat = starterBeat(STARTERS[0].id);
  const bytes = encodeMidi(beat, { mode: 'pattern', pattern: 'A', repeats: 1 });
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'MThd');
  assert.equal(String.fromCharCode(...bytes.slice(14, 18)), 'MTrk');
  const length = new DataView(bytes.buffer).getUint32(18);
  assert.equal(bytes.length, 22 + length);
  assert.deepEqual([...bytes.slice(-4)], [0, 0xff, 0x2f, 0]);
  const tempoAt = bytes.findIndex((byte, i) => byte === 0xff && bytes[i + 1] === 0x51);
  const firstNote = bytes.findIndex(byte => (byte & 0xf0) === 0x90);
  assert.ok(tempoAt > 0 && tempoAt < firstNote);
});

test('share links round-trip and junk is rejected', () => {
  for (let seed = 0; seed < 60; seed++) {
    const beat = randomBeat(seed);
    assert.deepEqual(decodeShare(encodeShare(beat)), beat);
  }
  const named = update(starterBeat(STARTERS[1].id), { name: 'Café ☕ beat' });
  assert.deepEqual(decodeShare(encodeShare(named)), named);
  for (const junk of ['', '!!!', 'abc', 'e30', encodeShare(blankBeat()).slice(0, 5)]) {
    const result = decodeShare(junk);
    if (result !== null) assert.deepEqual(readBeat(result), result, junk);
  }
  assert.equal(decodeShare('!!!'), null);
});

test('random beats are reproducible and valid', () => {
  for (const seed of [0, 1, 42, 0xffffffff]) {
    const beat = randomBeat(seed);
    assert.deepEqual(randomBeat(seed), beat);
    assert.deepEqual(readBeat(beat), beat);
    assert.ok(!beatEmpty(beat));
  }
  assert.notDeepEqual(randomBeat(1), randomBeat(2));
});

test('every kit sound is finite and within full scale', () => {
  const rate = 22050;
  for (const kit of KITS) {
    for (const lane of LANE_IDS) {
      const pitch = lane === 'bass' ? 36 : lane === 'chords' ? 60 : undefined;
      const sound = synthesize(kit.id, lane, pitch, rate);
      assert.ok(sound.length > 0 && sound.length < rate * 6, kit.id + ' ' + lane);
      assert.ok(sound.every(Number.isFinite), kit.id + ' ' + lane);
      const top = peak(sound);
      assert.ok(top > 0.05 && top <= 1, kit.id + ' ' + lane + ' ' + top);
    }
  }
});

test('loop-ready mixes are exactly one loop long and never clip', () => {
  const loopFrames = 1000;
  const channel = () => Float32Array.from({ length: 1500 }, (_, i) => Math.sin(i / 3) * 1.4);
  const loop = finishMix([channel(), channel()], 44100, { loopFrames, loopReady: true });
  assert.equal(loop[0].length, loopFrames);
  assert.ok(peak(loop[0]) <= 0.98 + 1e-6);
  const tail = new Float32Array(1500);
  tail[10] = 0.5;
  const trimmed = finishMix([tail, tail.slice()], 44100, { loopFrames });
  assert.equal(trimmed[0].length, loopFrames);
});

test('file names are tidy', () => {
  assert.equal(fileName(update(blankBeat(), { name: 'Late Night Café!', tempo: 90 }), 'wav'), 'late-night-cafe-90bpm.wav');
  assert.equal(fileName(update(blankBeat(), { name: '★★★', tempo: 120 }), 'mid'), 'beat-120bpm.mid');
});
