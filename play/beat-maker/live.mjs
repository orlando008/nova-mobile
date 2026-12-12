// A performance edits an ordinary pattern so saved beats, links, WAV and MIDI all use the same notes.
import { ACCENT, ON, SCALES, setStep } from '../../carts/beat-maker/code.js?v=1';

// The queue contains the most recent audible step and any already scheduled future steps.
// Compare actual start times, including swing, across a bar boundary.
export function nearestTick(queue, next, now) {
  let closest = next;
  for (const point of queue) {
    if (Math.abs(point.time - now) <= Math.abs(closest.time - now)) closest = point;
  }
  return closest;
}

export function padLayout(beat) {
  const degrees = SCALES[beat.scale].steps.length === 5 ? [0, 2, 3, 4] : [0, 3, 4, 5];
  const notes = ['chords', 'bass'].flatMap(lane => degrees.map(degree => ({ lane, degree })));
  const drums = ['hat', 'open', 'perc', 'crash', 'kick', 'snare', 'clap', 'tom'];
  return [...notes, ...drums.map(lane => ({ lane }))];
}

// One undo per recording pass, even when it spans several loops. Empty passes do not consume history.
export function recorder() {
  const history = [];
  let armed = false;
  let first = true;
  return {
    get recording() { return armed; },
    get canUndo() { return history.length > 0; },
    arm(value) {
      armed = value;
      first = true;
    },
    reset() {
      this.arm(false);
      history.length = 0;
    },
    hit(beat, key, step, { lane, degree }) {
      if (!armed) return beat;
      const pattern = beat.patterns[key];
      const velocity = pattern.steps[lane][step];
      if (velocity >= ON && (degree === undefined || pattern.notes[lane][step] === degree)) return beat;
      if (first) {
        history.push({ key, pattern });
        if (history.length > 16) history.shift();
        first = false;
      }
      return setStep(beat, key, lane, step, velocity === ACCENT ? ACCENT : ON, degree);
    },
    undo(beat) {
      this.arm(false);
      const take = history.pop();
      return take ? { ...beat, patterns: { ...beat.patterns, [take.key]: take.pattern } } : beat;
    },
  };
}
