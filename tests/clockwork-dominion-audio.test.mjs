import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createAudio } from '../play/clockwork-dominion/audio.mjs';

const scores = JSON.parse(readFileSync(new URL('../carts/clockwork-dominion/assets/scores.json', import.meta.url)));
const parameter = () => ({
  value: 0,
  setValueAtTime() {},
  setTargetAtTime() {},
  exponentialRampToValueAtTime() {},
});

function node(...params) {
  return {
    connect(target) { return target; },
    ...Object.fromEntries(params.map(name => [name, parameter()])),
  };
}

for (const [rate, delayed] of [[44100, false], [48000, true]]) {
  test(`Clockwork Dominion plays at ${rate} Hz with ${delayed ? 'a delayed score' : 'a loaded score'}`, t => {
    const impulseRates = [];
    const notesStarted = [];
    class AudioContext {
      currentTime = 0;
      destination = node();
      sampleRate = rate;
      state = 'running';

      createBuffer(channels, length, sampleRate) {
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return { sampleRate, getChannelData: index => data[index] };
      }

      createConvolver() {
        const convolver = node();
        Object.defineProperty(convolver, 'buffer', {
          set(buffer) {
            // A mismatched response throws in a real browser when assigned to the convolver.
            assert.equal(buffer.sampleRate, rate);
            impulseRates.push(buffer.sampleRate);
          },
        });
        return convolver;
      }

      createBufferSource() {
        return { ...node('playbackRate'), start: at => notesStarted.push(at), stop() {} };
      }

      createGain() { return node('gain'); }
      createDynamicsCompressor() { return node('threshold', 'knee', 'ratio', 'attack', 'release'); }
      createBiquadFilter() { return node('frequency', 'Q'); }
    }
    const originalWindow = globalThis.window;
    globalThis.window = { AudioContext };
    t.after(() => { globalThis.window = originalWindow; });
    t.mock.method(globalThis, 'setInterval', () => 0);

    const audio = createAudio();
    audio.track('shop');
    if (!delayed) audio.setScores(scores);
    audio.unlock();
    if (delayed) {
      assert.equal(notesStarted.length, 0);
      audio.setScores(scores);
    }
    assert.deepEqual(impulseRates, [rate]);
    assert(notesStarted.length > 0);
  });
}
