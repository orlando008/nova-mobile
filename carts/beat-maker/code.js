// Beat Maker: the beat model, starter beats, timing, sound synthesis and file encoders.
//
// Everything here is pure and deterministic. There is no DOM, no Web Audio, no clock and no global random generator,
// so the tests run in Node, and the same beat always gives the same events, the same samples and the same files.
// The page (play/beat-maker/) turns the events into sound with Web Audio, live and offline.

export const STEPS = 32;
export const PATTERN_KEYS = ['A', 'B', 'C', 'D'];
export const SONG_MAX = 16;
export const TEMPO = { min: 60, max: 180 };
export const SWING_MAX = 0.5;
export const DEGREE_MAX = 14;
export const OFF = 0;
export const SOFT = 1;
export const ON = 2;
export const ACCENT = 3;
export const VELOCITY_GAIN = [0, 0.45, 0.8, 1];
export const EXPORT_SAMPLE_RATE = 44100;
export const NOTE_LANES = ['bass', 'chords'];

// Lanes, in the order the advanced view shows them. `simple` lanes are the ones the simple view shows.
// `send` is the share of the lane that goes to the room reverb, and `pan` its default place in the stereo field.
export const LANES = [
  { id: 'kick', name: 'Kick', simple: true, color: '#ff5d73', send: 0, pan: 0 },
  { id: 'snare', name: 'Snare', simple: true, color: '#ffb347', send: 0.35, pan: 0 },
  { id: 'clap', name: 'Clap', simple: true, color: '#ff7ad9', send: 0.45, pan: 0.05 },
  { id: 'hat', name: 'Hi-hat', simple: true, color: '#41dcff', send: 0.1, pan: 0.18 },
  { id: 'open', name: 'Open hat', simple: true, color: '#3fd6a8', send: 0.2, pan: 0.18 },
  { id: 'perc', name: 'Perc', simple: true, color: '#b8ef4b', send: 0.3, pan: -0.25 },
  { id: 'tom', name: 'Tom', simple: false, color: '#ff8f4d', send: 0.3, pan: -0.15 },
  { id: 'crash', name: 'Crash', simple: false, color: '#ffe066', send: 0.25, pan: -0.1 },
  { id: 'bass', name: 'Bass', simple: true, color: '#a98bff', send: 0, pan: 0 },
  { id: 'chords', name: 'Chords', simple: false, color: '#6ea8ff', send: 0.55, pan: 0 },
];
export const LANE_IDS = LANES.map(lane => lane.id);
const laneById = Object.fromEntries(LANES.map(lane => [lane.id, lane]));

export const KITS = [
  { id: 'boombap', name: 'Boom Bap', blurb: 'Dusty drums and warm keys', color: '#ffb347', tempo: 90, perc: 'Shaker' },
  { id: 'trap', name: 'Trap', blurb: 'Booming 808s and crisp hats', color: '#ff5d73', tempo: 140, perc: 'Rim' },
  { id: 'house', name: 'House', blurb: 'Punchy kick, big clap, organ stabs', color: '#41dcff', tempo: 124,
    perc: 'Cowbell' },
  { id: 'arcade', name: 'Arcade', blurb: 'Bleepy video game sounds', color: '#b8ef4b', tempo: 150, perc: 'Blip' },
];
const KIT_IDS = KITS.map(kit => kit.id);

export const SCALES = {
  minor: { name: 'Minor', steps: [0, 2, 3, 5, 7, 8, 10] },
  major: { name: 'Major', steps: [0, 2, 4, 5, 7, 9, 11] },
  dorian: { name: 'Dorian', steps: [0, 2, 3, 5, 7, 9, 10] },
  pentatonic: { name: 'Pentatonic', steps: [0, 3, 5, 7, 10] },
};
export const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const round2 = value => Math.round(value * 100) / 100;

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
}

function clampNum(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? round2(Math.min(max, Math.max(min, number))) : fallback;
}

export function cleanName(value, fallback = 'My beat') {
  if (typeof value !== 'string') return fallback;
  const name = value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32);
  return name || fallback;
}

export function kitOf(id) {
  return KITS.find(kit => kit.id === id) ?? KITS[0];
}

export function laneOf(id) {
  return laneById[id];
}

export function laneLabel(beat, id) {
  return id === 'perc' ? kitOf(beat.kit).perc : laneById[id].name;
}

export function defaultMix(id) {
  return { vol: 0.8, pan: laneById[id].pan, mute: false, solo: false };
}

export function emptyPattern() {
  const steps = {};
  const notes = {};
  for (const id of LANE_IDS) steps[id] = new Array(STEPS).fill(OFF);
  for (const id of NOTE_LANES) notes[id] = new Array(STEPS).fill(0);
  return { steps, notes };
}

function readPattern(raw) {
  const pattern = emptyPattern();
  if (!raw || typeof raw !== 'object') return pattern;
  for (const id of LANE_IDS) {
    const source = Array.isArray(raw.steps?.[id]) ? raw.steps[id] : [];
    for (let i = 0; i < STEPS; i++) pattern.steps[id][i] = clampInt(source[i], OFF, ACCENT, OFF);
  }
  for (const id of NOTE_LANES) {
    const source = Array.isArray(raw.notes?.[id]) ? raw.notes[id] : [];
    for (let i = 0; i < STEPS; i++) pattern.notes[id][i] = clampInt(source[i], 0, DEGREE_MAX, 0);
  }
  return pattern;
}

// Reads any value (a save, a shared link, an older format) into a complete, valid beat.
export function readBeat(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const beat = {
    format: 1,
    name: cleanName(source.name),
    kit: KIT_IDS.includes(source.kit) ? source.kit : 'boombap',
    tempo: clampInt(source.tempo, TEMPO.min, TEMPO.max, 92),
    swing: clampNum(source.swing, 0, SWING_MAX, 0),
    key: clampInt(source.key, 0, 11, 9),
    scale: typeof source.scale === 'string' && has(SCALES, source.scale) ? source.scale : 'minor',
    length: Number(source.length) === 32 ? 32 : 16,
    reverb: clampNum(source.reverb, 0, 1, 0.25),
    lofi: clampNum(source.lofi, 0, 1, 0),
    volume: clampNum(source.volume, 0, 1, 0.85),
    mixer: {},
    patterns: {},
    song: [],
    play: source.play === 'song' ? 'song' : 'pattern',
  };
  for (const id of LANE_IDS) {
    const mix = source.mixer?.[id] ?? {};
    const fallback = defaultMix(id);
    beat.mixer[id] = {
      vol: clampNum(mix.vol, 0, 1, fallback.vol),
      pan: clampNum(mix.pan, -1, 1, fallback.pan),
      mute: mix.mute === true,
      solo: mix.solo === true,
    };
  }
  for (const key of PATTERN_KEYS) beat.patterns[key] = readPattern(source.patterns?.[key]);
  if (Array.isArray(source.song)) {
    beat.song = source.song.filter(key => PATTERN_KEYS.includes(key)).slice(0, SONG_MAX);
  }
  if (!beat.song.length) beat.song = ['A'];
  return beat;
}

const copy = beat => JSON.parse(JSON.stringify(beat));

export function update(beat, fields) {
  return readBeat({ ...beat, ...fields });
}

export function setStep(beat, key, lane, step, velocity, degree) {
  const next = copy(beat);
  const pattern = next.patterns[key];
  pattern.steps[lane][step] = clampInt(velocity, OFF, ACCENT, OFF);
  if (degree !== undefined && NOTE_LANES.includes(lane)) {
    pattern.notes[lane][step] = clampInt(degree, 0, DEGREE_MAX, 0);
  }
  return next;
}

export function toggleStep(beat, key, lane, step, degree = 0) {
  const on = beat.patterns[key].steps[lane][step] > OFF;
  return on ? setStep(beat, key, lane, step, OFF) : setStep(beat, key, lane, step, ON, degree);
}

export function setMix(beat, lane, fields) {
  const next = copy(beat);
  Object.assign(next.mixer[lane], fields);
  return readBeat(next);
}

export function clearPattern(beat, key) {
  const next = copy(beat);
  next.patterns[key] = emptyPattern();
  return next;
}

export function clearLane(beat, key, lane) {
  const next = copy(beat);
  next.patterns[key].steps[lane].fill(OFF);
  if (NOTE_LANES.includes(lane)) next.patterns[key].notes[lane].fill(0);
  return next;
}

export function copyPattern(beat, from, to) {
  const next = copy(beat);
  next.patterns[to] = copy(beat.patterns[from]);
  return next;
}

// Rotates a lane's steps (and notes) within the pattern's length, one step later (+1) or earlier (-1).
export function shiftLane(beat, key, lane, direction) {
  const next = copy(beat);
  const length = beat.length;
  const rotate = list => {
    const part = list.slice(0, length);
    const moved = part.map((_, i) => part[(i - direction + length) % length]);
    return [...moved, ...list.slice(length)];
  };
  next.patterns[key].steps[lane] = rotate(next.patterns[key].steps[lane]);
  if (NOTE_LANES.includes(lane)) next.patterns[key].notes[lane] = rotate(next.patterns[key].notes[lane]);
  return next;
}

// Puts a hit every `every` steps, starting at `offset`, replacing the lane's steps.
export function fillLane(beat, key, lane, every, offset = 0, degree = 0) {
  let next = clearLane(beat, key, lane);
  for (let step = offset; step < beat.length; step += every) next = setStep(next, key, lane, step, ON, degree);
  return next;
}

export function laneActive(beat, key, lane) {
  return beat.patterns[key].steps[lane].slice(0, beat.length).some(Boolean);
}

export function patternEmpty(beat, key) {
  return !LANE_IDS.some(lane => laneActive(beat, key, lane));
}

export function beatEmpty(beat) {
  return PATTERN_KEYS.every(key => patternEmpty(beat, key));
}

export function audibleLanes(beat) {
  const solo = LANE_IDS.some(id => beat.mixer[id].solo);
  return new Set(LANE_IDS.filter(id => !beat.mixer[id].mute && (!solo || beat.mixer[id].solo)));
}

// --- Pitch -----------------------------------------------------------------------------------------------------

function rootPitch(beat, lane) {
  const shift = ((beat.key + 5) % 12) - 5; // keeps every key within a fourth of C
  return (lane === 'bass' ? 36 : 60) + shift;
}

export function degreeCount(beat) {
  return SCALES[beat.scale].steps.length * 2 + 1;
}

export function degreePitch(beat, lane, degree) {
  const steps = SCALES[beat.scale].steps;
  return rootPitch(beat, lane) + steps[degree % steps.length] + 12 * Math.floor(degree / steps.length);
}

// A chord built from every other note of the scale, kept in one octave and a third above the root.
export function chordPitches(beat, degree) {
  const top = rootPitch(beat, 'chords') + 16;
  const pitches = [0, 2, 4].map(i => degreePitch(beat, 'chords', degree + i)).map(p => (p > top ? p - 12 : p));
  return [...new Set(pitches)].sort((a, b) => a - b);
}

export function noteName(pitch) {
  return NOTE_NAMES[((pitch % 12) + 12) % 12];
}

export function degreeName(beat, lane, degree) {
  return noteName(degreePitch(beat, lane, degree));
}

// --- Timing ----------------------------------------------------------------------------------------------------

export function stepSeconds(tempo) {
  return 60 / tempo / 4;
}

// Swing delays every second sixteenth note. At 0.33 it is a triplet shuffle.
export function swingDelay(beat, step) {
  return step % 2 ? beat.swing * stepSeconds(beat.tempo) : 0;
}

function holdSteps(steps, step, length, cap) {
  let i = 1;
  while (i < cap && i < length && !steps[(step + i) % length]) i++;
  return i;
}

// The sounds that start on one step of one pattern. Note lanes hold until their next hit (wrapping in the pattern).
export function stepEvents(beat, key, step) {
  const pattern = beat.patterns[key];
  const events = [];
  for (const lane of LANE_IDS) {
    const velocity = pattern.steps[lane][step];
    if (!velocity) continue;
    const event = { lane, gain: VELOCITY_GAIN[velocity] };
    if (lane === 'bass') event.pitches = [degreePitch(beat, 'bass', pattern.notes.bass[step])];
    if (lane === 'chords') event.pitches = chordPitches(beat, pattern.notes.chords[step]);
    if (event.pitches) {
      const hold = holdSteps(pattern.steps[lane], step, beat.length, lane === 'bass' ? 8 : 16);
      event.dur = hold * stepSeconds(beat.tempo) - 0.01;
    }
    events.push(event);
  }
  return events;
}

export function arrangement(beat, mode, pattern = 'A') {
  return mode === 'song' ? beat.song.slice() : [PATTERN_KEYS.includes(pattern) ? pattern : 'A'];
}

// Every sound in an export, in time order, with its start time in seconds.
export function timeline(beat, { mode = 'pattern', pattern = 'A', repeats = 1 } = {}) {
  const keys = arrangement(beat, mode, pattern);
  const step = stepSeconds(beat.tempo);
  const events = [];
  let pass = 0;
  for (let r = 0; r < repeats; r++) {
    for (const key of keys) {
      for (let s = 0; s < beat.length; s++) {
        const time = (pass * beat.length + s) * step + swingDelay(beat, s);
        for (const event of stepEvents(beat, key, s)) events.push({ time, ...event });
      }
      pass++;
    }
  }
  return { events, duration: pass * beat.length * step, bars: (pass * beat.length) / 16 };
}

export function exportSeconds(beat, options) {
  const keys = arrangement(beat, options.mode, options.pattern);
  return keys.length * options.repeats * beat.length * stepSeconds(beat.tempo);
}

// --- Starter beats ---------------------------------------------------------------------------------------------
// Drum lanes: '.' off, 'o' soft, 'x' on, 'X' accent. Note lanes: '.' off, otherwise the scale degree in base 36.

const STARTERS_DATA = [
  { id: 'boombap', name: 'Boom Bap', kit: 'boombap', tempo: 90, swing: 0.18, key: 9, scale: 'minor', lofi: 0.15,
    lanes: { kick: 'X......x..x.....', snare: '....X.......X...', hat: 'x.o.x.o.x.o.x.ox', perc: '..o...o...o...o.',
      bass: '0......0..3.....', chords: '0.......5.......' } },
  { id: 'trap', name: 'Trap', kit: 'trap', tempo: 140, key: 1, scale: 'minor', reverb: 0.3,
    lanes: { kick: 'X.....x...x.....', snare: '........X.......', clap: '........x.......',
      hat: 'x.x.x.x.x.x.xxxx', open: '.......o........', perc: '...o.......o..o.', bass: '0.....0...5.....',
      chords: '0.......5.......' } },
  { id: 'house', name: 'House', kit: 'house', tempo: 124, swing: 0.06, key: 5, scale: 'minor',
    lanes: { kick: 'X...X...X...X...', clap: '....X.......X...', hat: 'o...o...o...o...', open: '..x...x...x...x.',
      perc: '......o.......o.', bass: '..0...0...0...3.', chords: '...0......3.....' } },
  { id: 'reggaeton', name: 'Reggaeton', kit: 'trap', tempo: 95, key: 2, scale: 'minor',
    lanes: { kick: 'X...x...X...x...', snare: '...x..x....x..x.', hat: 'o.o.o.o.o.o.o.o.', bass: '0...0...3...3...',
      chords: '0.......3.......' } },
  { id: 'rock', name: 'Rock', kit: 'boombap', tempo: 112, key: 4, scale: 'minor', reverb: 0.3,
    lanes: { kick: 'X.......X.x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', crash: 'X...............',
      bass: '0.0.0.0.3.3.4.4.' } },
  { id: 'funk', name: 'Funk', kit: 'boombap', tempo: 100, swing: 0.12, key: 4, scale: 'dorian',
    lanes: { kick: 'X.x....x..x...x.', snare: '....X..o.o..X..o', hat: 'XoxoXoxoXoxoXoxo', bass: '0..0..7...3..5..',
      chords: '..0.....0.....3.' } },
  { id: 'lofi', name: 'Lo-fi', kit: 'boombap', tempo: 78, swing: 0.3, key: 5, scale: 'major', lofi: 0.55,
    reverb: 0.35,
    lanes: { kick: 'X......x.x......', snare: '....X.......X...', hat: 'x.o.x.o.x.o.x.o.', perc: '..o...o...o...o.',
      bass: '0......0.3......', chords: '0...5...3...4...' } },
  { id: 'arcade', name: 'Arcade', kit: 'arcade', tempo: 150, key: 0, scale: 'major',
    lanes: { kick: 'X.......X.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', perc: '...x.......x....',
      bass: '0.7.0.7.5.c.4.b.', chords: '0.......5...4...' } },
];

export const STARTERS = STARTERS_DATA.map(({ id, name, kit, tempo }) => ({ id, name, kit, tempo }));
const DRUM_CHARS = { '.': OFF, o: SOFT, x: ON, X: ACCENT };

function patternFrom(lanes) {
  const pattern = emptyPattern();
  for (const [lane, text] of Object.entries(lanes)) {
    [...text].forEach((char, step) => {
      if (NOTE_LANES.includes(lane)) {
        if (char === '.') return;
        pattern.steps[lane][step] = ON;
        pattern.notes[lane][step] = parseInt(char, 36);
      } else {
        pattern.steps[lane][step] = DRUM_CHARS[char] ?? OFF;
      }
    });
  }
  return pattern;
}

export function starterBeat(id) {
  const data = STARTERS_DATA.find(starter => starter.id === id) ?? STARTERS_DATA[0];
  const { lanes, id: _, ...fields } = data;
  return readBeat({ ...fields, patterns: { A: patternFrom(lanes) }, song: ['A'] });
}

export function blankBeat(kit = 'boombap') {
  return readBeat({ name: 'My beat', kit, tempo: kitOf(kit).tempo });
}

// --- Surprise beats --------------------------------------------------------------------------------------------

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ADJECTIVES = ['Neon', 'Midnight', 'Golden', 'Velvet', 'Cosmic', 'Rusty', 'Sunny', 'Electric', 'Lazy', 'Turbo',
  'Crystal', 'Dusty', 'Rainy', 'Bouncy', 'Moonlit', 'Rocket'];
const NOUNS = ['Groove', 'Bounce', 'Shuffle', 'Drift', 'Strut', 'Ride', 'Rush', 'Glow', 'Stomp', 'Wave', 'Swing',
  'Jam', 'Cruise', 'Parade', 'Sprint', 'Daydream'];
const PROGRESSIONS = [[0, 5, 3, 4], [0, 3, 4, 3], [0, 5, 6, 4], [5, 3, 0, 4], [0, 4, 5, 3], [0, 6, 5, 6]];
const TEMPOS = { boombap: [84, 98], trap: [130, 150], house: [120, 128], arcade: [138, 160] };

// A new one-bar beat in the style of a random kit. The same seed always gives the same beat.
export function randomBeat(seed) {
  const r = random(seed);
  const chance = p => r() < p;
  const pick = list => list[Math.floor(r() * list.length)];
  const kit = pick(KIT_IDS);
  const [low, high] = TEMPOS[kit];
  const halfTime = kit === 'trap';
  const backbeat = halfTime ? [8] : [4, 12];
  const lanes = Object.fromEntries(LANE_IDS.map(id => [id, new Array(16).fill(OFF)]));
  const notes = { bass: new Array(16).fill(0), chords: new Array(16).fill(0) };

  if (kit === 'house') {
    for (let s = 0; s < 16; s += 4) lanes.kick[s] = s ? ON : ACCENT;
  } else {
    lanes.kick[0] = ACCENT;
    for (let s = 1; s < 16; s++) {
      if (backbeat.includes(s)) continue;
      const odds = s % 4 === 0 ? 0.3 : s % 2 === 0 ? 0.28 : 0.12;
      if (chance(odds)) lanes.kick[s] = ON;
    }
  }
  const snareLane = kit === 'house' || chance(0.25) ? 'clap' : 'snare';
  for (const s of backbeat) lanes[snareLane][s] = ACCENT;
  if (snareLane === 'snare' && chance(0.45)) for (const s of backbeat) lanes.clap[s] = ON;
  if (kit === 'boombap') for (let s = 1; s < 16; s += 2) if (chance(0.1)) lanes.snare[s] = SOFT;

  const hatMode = pick(halfTime ? ['eighths', 'sixteenths', 'rolls'] : ['eighths', 'sixteenths', 'offbeats']);
  for (let s = 0; s < 16; s++) {
    if (hatMode === 'offbeats') {
      if (s % 4 === 2) lanes.open[s] = ON;
    } else if (hatMode === 'eighths' ? s % 2 === 0 : true) {
      lanes.hat[s] = s % 4 === 0 ? ON : SOFT;
    }
  }
  if (hatMode === 'rolls') for (let s = 0; s < 16; s++) lanes.hat[s] = s % 2 === 0 || s >= 12 ? ON : OFF;
  if (hatMode !== 'offbeats' && chance(0.5)) {
    const s = pick([6, 10, 14]);
    lanes.open[s] = ON;
    lanes.hat[s] = OFF;
    lanes.hat[s + 1] = OFF;
  }
  for (let s = 1; s < 16; s += 2) if (chance(0.16)) lanes.perc[s] = SOFT;
  if (chance(0.3)) lanes.crash[0] = ON;
  if (chance(0.3)) [13, 14, 15].forEach(s => { lanes.tom[s] = ON; });

  const scale = pick(['minor', 'minor', 'minor', 'major', 'dorian']);
  const degrees = [0, 0, 0, 3, 4, 5, 7];
  for (let s = 0; s < 16; s++) {
    if ((lanes.kick[s] && chance(0.8)) || (s % 2 === 0 && chance(0.08))) {
      lanes.bass[s] = ON;
      notes.bass[s] = s === 0 ? 0 : pick(degrees);
    }
  }
  const progression = pick(PROGRESSIONS);
  const changes = chance(0.5) ? [0, 4, 8, 12] : [0, 8];
  changes.forEach((s, i) => {
    lanes.chords[s] = ON;
    notes.chords[s] = progression[changes.length === 4 ? i : i * 2];
  });

  const pattern = emptyPattern();
  for (const id of LANE_IDS) lanes[id].forEach((v, s) => { pattern.steps[id][s] = v; });
  for (const id of NOTE_LANES) notes[id].forEach((v, s) => { pattern.notes[id][s] = v; });
  return readBeat({
    name: pick(ADJECTIVES) + ' ' + pick(NOUNS),
    kit,
    tempo: low + Math.floor(r() * (high - low + 1)),
    swing: kit === 'boombap' ? round2(0.08 + r() * 0.17) : 0,
    key: Math.floor(r() * 12),
    scale,
    reverb: round2(0.15 + r() * 0.2),
    lofi: kit === 'boombap' && chance(0.4) ? 0.35 : 0,
    patterns: { A: pattern },
  });
}

// --- Sound synthesis -------------------------------------------------------------------------------------------
// Every sound is made here from oscillators, filtered noise and envelopes, so the cart ships no samples and the
// sounds are the same on every device. Each function returns a mono Float32Array at the given sample rate.

const TAU = Math.PI * 2;
const hz = pitch => 440 * 2 ** ((pitch - 69) / 12);
const fall = (t, time) => Math.exp(-t / time);
const rise = (t, time) => (time > 0 ? Math.min(1, t / time) : 1);
const samples = (sr, seconds) => new Float32Array(Math.max(1, Math.round(sr * seconds)));

function wave(kind, phase) {
  const p = phase - Math.floor(phase);
  if (kind === 'square') return p < 0.5 ? 1 : -1;
  if (kind === 'pulse') return p < 0.25 ? 1 : -1;
  if (kind === 'triangle') return 4 * Math.abs(p - 0.5) - 1;
  if (kind === 'saw') return 2 * p - 1;
  return Math.sin(TAU * p);
}

function noise(length, seed, hold = 1) {
  const r = random(seed);
  const out = new Float32Array(length);
  let value = 0;
  for (let i = 0; i < length; i++) {
    if (i % hold === 0) value = r() * 2 - 1;
    out[i] = value;
  }
  return out;
}

// A second-order filter (Robert Bristow-Johnson's cookbook), run in place.
function filter(buffer, type, frequency, q, sr) {
  const w = (TAU * Math.min(frequency, sr * 0.45)) / sr;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0;
  let b1;
  let b2;
  if (type === 'lowpass') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
  else if (type === 'highpass') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
  else [b0, b1, b2] = [alpha, 0, -alpha];
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < buffer.length; i++) {
    const x = buffer[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buffer[i] = y;
  }
  return buffer;
}

function filters(buffer, list, sr) {
  for (const [type, frequency, q] of list ?? []) filter(buffer, type, frequency, q, sr);
  return buffer;
}

function drive(buffer, amount) {
  if (!amount || amount <= 1) return buffer;
  const k = Math.tanh(amount);
  for (let i = 0; i < buffer.length; i++) buffer[i] = Math.tanh(buffer[i] * amount) / k;
  return buffer;
}

function crush(buffer, levels) {
  if (!levels) return buffer;
  for (let i = 0; i < buffer.length; i++) buffer[i] = Math.round(buffer[i] * levels) / levels;
  return buffer;
}

export function peak(buffer) {
  let max = 0;
  for (let i = 0; i < buffer.length; i++) max = Math.max(max, Math.abs(buffer[i]));
  return max;
}

function fadeEnd(buffer, sr, seconds = 0.012) {
  const n = Math.min(buffer.length, Math.round(sr * seconds));
  for (let i = 0; i < n; i++) buffer[buffer.length - 1 - i] *= i / n;
  return buffer;
}

// Kicks and toms: an oscillator whose pitch falls from f0 to f1, with an optional click of noise.
function boom(sr, o) {
  const out = samples(sr, o.length);
  const hiss = noise(out.length, o.seed ?? 1, o.hold ?? 1);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    phase += (o.f1 + (o.f0 - o.f1) * fall(t, o.bend)) / sr;
    const body = wave(o.wave ?? 'sine', phase) * rise(t, 0.0015) * fall(t, o.decay);
    out[i] = body + hiss[i] * (o.click ?? 0) * fall(t, o.clickDecay ?? 0.003);
  }
  return fadeEnd(crush(drive(out, o.drive), o.crush), sr);
}

// Snares: a short two-tone body under a burst of filtered noise.
function snap(sr, o) {
  const out = samples(sr, o.length);
  const hiss = filters(noise(out.length, o.seed ?? 2, o.hold ?? 1), o.filters, sr);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    phase += (o.tone * (1 + 0.4 * fall(t, 0.008))) / sr;
    const body = (wave(o.wave ?? 'sine', phase) + 0.5 * wave(o.wave ?? 'sine', phase * 1.78)) * fall(t, o.toneDecay);
    out[i] = body * o.toneLevel + hiss[i] * fall(t, o.noiseDecay) * o.noiseLevel * rise(t, 0.001);
  }
  return fadeEnd(crush(drive(out, o.drive), o.crush), sr);
}

// Claps: three quick bursts of band-passed noise and a short tail.
function clap(sr, o) {
  const out = filters(noise(Math.round(sr * o.length), o.seed ?? 3, o.hold ?? 1), o.filters, sr);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let env = 0;
    for (const start of [0, 0.011, 0.022]) if (t >= start) env = Math.max(env, fall(t - start, 0.006));
    if (t >= 0.031) env = Math.max(env, 0.85 * fall(t - 0.031, o.tail));
    out[i] *= env;
  }
  return fadeEnd(crush(drive(out, o.drive), o.crush), sr);
}

// Cymbals: six square waves at inharmonic ratios (as in classic drum machines) and noise, high-passed.
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
function metal(sr, o) {
  const out = samples(sr, o.length);
  const hiss = noise(out.length, o.seed ?? 4, o.hold ?? 1);
  const tune = o.tune ?? 1;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let ring = 0;
    for (const f of METAL) ring += wave('square', t * f * tune);
    out[i] = (ring / 6) * (o.metal ?? 0.6) + hiss[i] * (o.noise ?? 0.6);
  }
  filters(out, o.filters, sr);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] *= rise(t, o.attack ?? 0.0005) * fall(t, o.decay);
  }
  return fadeEnd(crush(out, o.crush), sr);
}

function rim(sr) {
  const out = samples(sr, 0.12);
  const hiss = filter(noise(out.length, 5), 'bandpass', 2500, 1, sr);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = (0.6 * Math.sin(TAU * 1700 * t) + 0.4 * Math.sin(TAU * 820 * t)) * fall(t, 0.014) +
      hiss[i] * 0.6 * fall(t, 0.006);
  }
  return fadeEnd(filter(out, 'highpass', 400, 0.7, sr), sr);
}

function cowbell(sr) {
  const out = samples(sr, 0.6);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = (wave('square', t * 540) + wave('square', t * 800)) * 0.5;
  }
  filter(out, 'bandpass', 2640, 1.2, sr);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] *= 0.75 * fall(t, 0.02) + 0.25 * fall(t, 0.2);
  }
  return fadeEnd(out, sr);
}

function blip(sr) {
  const out = samples(sr, 0.14);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    phase += (t < 0.03 ? 1046.5 : 1568) / sr;
    out[i] = wave('square', phase) * 0.6 * fall(t, 0.06);
  }
  return fadeEnd(crush(out, 8), sr);
}

// Bass voices hold for up to 2.4 seconds; the player cuts them at the next note.
function sub808(sr, pitch) {
  const out = samples(sr, 2.4);
  const f = hz(pitch);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    phase += (f * (1 + 0.35 * fall(t, 0.03))) / sr;
    out[i] = Math.sin(TAU * phase) * rise(t, 0.004) * fall(t, 1.1);
  }
  return fadeEnd(drive(out, 2.4), sr);
}

function warmBass(sr, pitch) {
  const out = samples(sr, 2.4);
  const f = hz(pitch);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const p = f * t;
    out[i] = (wave('sine', p) + 0.35 * wave('triangle', p)) * rise(t, 0.005) * (0.3 + 0.7 * fall(t, 0.22)) *
      fall(t, 2.2);
  }
  return fadeEnd(drive(filter(out, 'lowpass', 900, 0.7, sr), 1.4), sr);
}

// A resonant low-pass (state variable) sweeping down over two slightly detuned saws.
function acidBass(sr, pitch) {
  const out = samples(sr, 2.4);
  const f = hz(pitch);
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const x = (wave('saw', f * 1.004 * t) + wave('saw', f * 0.996 * t)) * 0.5;
    const cutoff = Math.min(160 + 2400 * fall(t, 0.08), sr / 6);
    const k = 2 * Math.sin((Math.PI * cutoff) / sr);
    const high = x - low - 0.45 * band;
    band += k * high;
    low += k * band;
    out[i] = low * rise(t, 0.003) * (0.65 + 0.35 * fall(t, 0.2)) * fall(t, 3);
  }
  return fadeEnd(drive(out, 1.3), sr);
}

function chipBass(sr, pitch) {
  const out = samples(sr, 2.4);
  const f = hz(pitch);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = (0.6 * wave('pulse', f * t) + 0.5 * wave('triangle', f * t)) * rise(t, 0.002) *
      (0.25 + 0.75 * fall(t, 0.4));
  }
  return fadeEnd(crush(out, 12), sr);
}

// Chord voices, one note each.
function fmKeys(sr, pitch, o) {
  const out = samples(sr, 3);
  const f = hz(pitch);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const index = o.index1 + (o.index0 - o.index1) * fall(t, o.indexDecay);
    const tremolo = 1 + (o.tremolo ?? 0) * Math.sin(TAU * 4.8 * t);
    out[i] = Math.sin(TAU * f * t + index * Math.sin(TAU * f * o.ratio * t)) * rise(t, 0.004) * fall(t, o.decay) *
      tremolo;
  }
  if (o.lowpass) filter(out, 'lowpass', o.lowpass, 0.7, sr);
  return fadeEnd(out, sr);
}

function organ(sr, pitch) {
  const out = samples(sr, 3);
  const f = hz(pitch);
  const drawbars = [[1, 1], [2, 0.6], [3, 0.4], [4, 0.25], [6, 0.15]];
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let sum = 0;
    for (const [h, a] of drawbars) sum += a * Math.sin(TAU * f * h * t);
    out[i] = sum * rise(t, 0.004) * (0.55 + 0.45 * fall(t, 0.12)) * fall(t, 2.2);
  }
  return fadeEnd(out, sr);
}

function chipKeys(sr, pitch) {
  const out = samples(sr, 3);
  const f = hz(pitch);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const vibrato = 1 + 0.006 * Math.sin(TAU * 6 * t) * Math.min(1, Math.max(0, (t - 0.15) / 0.2));
    phase += (f * vibrato) / sr;
    out[i] = wave('square', phase) * 0.5 * rise(t, 0.002) * fall(t, 0.9);
  }
  return fadeEnd(crush(out, 12), sr);
}

const SOUNDS = {
  boombap: {
    kick: sr => boom(sr, { length: 0.55, f0: 175, f1: 54, bend: 0.03, decay: 0.17, click: 0.6, drive: 2 }),
    snare: sr => snap(sr, { length: 0.4, tone: 200, toneDecay: 0.07, toneLevel: 0.5, noiseDecay: 0.17,
      noiseLevel: 0.9, filters: [['bandpass', 2600, 0.6]], drive: 2.2 }),
    clap: sr => clap(sr, { length: 0.45, tail: 0.13, filters: [['bandpass', 1200, 0.9]], drive: 1.5 }),
    hat: sr => metal(sr, { length: 0.14, decay: 0.045, metal: 0.35, noise: 0.8,
      filters: [['highpass', 7000, 0.7], ['lowpass', 10000, 0.7]] }),
    open: sr => metal(sr, { length: 1, decay: 0.32, metal: 0.35, noise: 0.8,
      filters: [['highpass', 6500, 0.7], ['lowpass', 10000, 0.7]] }),
    perc: sr => metal(sr, { length: 0.18, attack: 0.014, decay: 0.045, metal: 0, noise: 1,
      filters: [['bandpass', 6500, 1.4]] }),
    tom: sr => boom(sr, { length: 0.7, f0: 160, f1: 100, bend: 0.06, decay: 0.24, click: 0.2, drive: 1.5 }),
    crash: sr => metal(sr, { length: 2.2, decay: 0.8, tune: 1.6, metal: 0.4, noise: 0.8, attack: 0.002,
      filters: [['highpass', 4500, 0.7], ['lowpass', 11000, 0.7]] }),
    bass: warmBass,
    chords: (sr, pitch) => fmKeys(sr, pitch, { ratio: 1, index0: 1.6, index1: 0.15, indexDecay: 0.4, decay: 1.6,
      tremolo: 0.08, lowpass: 3500 }),
  },
  trap: {
    kick: sr => boom(sr, { length: 1.3, f0: 155, f1: 46, bend: 0.045, decay: 0.42, click: 0.5, drive: 1.8 }),
    snare: sr => snap(sr, { length: 0.35, tone: 190, toneDecay: 0.045, toneLevel: 0.55, noiseDecay: 0.12,
      noiseLevel: 0.85, filters: [['highpass', 1800, 0.7], ['lowpass', 11000, 0.7]], drive: 1.3 }),
    clap: sr => clap(sr, { length: 0.5, tail: 0.16, filters: [['bandpass', 1300, 0.9]] }),
    hat: sr => metal(sr, { length: 0.12, decay: 0.03, metal: 0.55, noise: 0.5,
      filters: [['bandpass', 10000, 0.9], ['highpass', 7500, 0.7]] }),
    open: sr => metal(sr, { length: 0.9, decay: 0.28, metal: 0.55, noise: 0.5,
      filters: [['bandpass', 10000, 0.9], ['highpass', 7000, 0.7]] }),
    perc: rim,
    tom: sr => boom(sr, { length: 0.8, f0: 150, f1: 92, bend: 0.06, decay: 0.28, click: 0.15, drive: 1.2 }),
    crash: sr => metal(sr, { length: 2.4, decay: 0.85, tune: 1.6, metal: 0.5, noise: 0.7, attack: 0.002,
      filters: [['highpass', 4800, 0.7]] }),
    bass: sub808,
    chords: (sr, pitch) => fmKeys(sr, pitch, { ratio: 2, index0: 2.2, index1: 0.3, indexDecay: 0.25, decay: 1.4 }),
  },
  house: {
    kick: sr => boom(sr, { length: 0.6, f0: 230, f1: 52, bend: 0.025, decay: 0.24, click: 0.8, drive: 1.6 }),
    snare: sr => snap(sr, { length: 0.35, tone: 220, toneDecay: 0.05, toneLevel: 0.5, noiseDecay: 0.16,
      noiseLevel: 0.8, filters: [['highpass', 1200, 0.7]], drive: 1.2 }),
    clap: sr => clap(sr, { length: 0.6, tail: 0.2, filters: [['bandpass', 1350, 0.8]], drive: 1.2 }),
    hat: sr => metal(sr, { length: 0.12, decay: 0.04, metal: 0.6, noise: 0.45,
      filters: [['bandpass', 9500, 0.8], ['highpass', 7000, 0.7]] }),
    open: sr => metal(sr, { length: 0.7, decay: 0.22, metal: 0.6, noise: 0.45,
      filters: [['bandpass', 9500, 0.8], ['highpass', 6500, 0.7]] }),
    perc: cowbell,
    tom: sr => boom(sr, { length: 0.6, f0: 200, f1: 120, bend: 0.05, decay: 0.2, click: 0.3 }),
    crash: sr => metal(sr, { length: 2, decay: 0.7, tune: 1.7, metal: 0.6, noise: 0.6, attack: 0.002,
      filters: [['highpass', 5000, 0.7]] }),
    bass: acidBass,
    chords: organ,
  },
  arcade: {
    kick: sr => boom(sr, { length: 0.3, f0: 240, f1: 55, bend: 0.035, decay: 0.12, wave: 'triangle', drive: 2,
      crush: 16 }),
    snare: sr => snap(sr, { length: 0.25, tone: 230, toneDecay: 0.04, toneLevel: 0.4, noiseDecay: 0.1,
      noiseLevel: 1, wave: 'square', hold: 3, crush: 16 }),
    clap: sr => clap(sr, { length: 0.35, tail: 0.1, hold: 4, filters: [['bandpass', 1500, 0.8]], crush: 16 }),
    hat: sr => metal(sr, { length: 0.08, decay: 0.025, metal: 0, noise: 1, hold: 2,
      filters: [['highpass', 6000, 0.7]], crush: 16 }),
    open: sr => metal(sr, { length: 0.5, decay: 0.15, metal: 0, noise: 1, hold: 2,
      filters: [['highpass', 6000, 0.7]], crush: 16 }),
    perc: blip,
    tom: sr => boom(sr, { length: 0.35, f0: 330, f1: 140, bend: 0.06, decay: 0.12, wave: 'triangle', crush: 16 }),
    crash: sr => metal(sr, { length: 1.2, decay: 0.45, metal: 0, noise: 1, hold: 3, attack: 0.002,
      filters: [['highpass', 3500, 0.7]], crush: 16 }),
    bass: chipBass,
    chords: chipKeys,
  },
};

const PEAKS = { kick: 0.95, snare: 0.72, clap: 0.62, hat: 0.3, open: 0.26, perc: 0.4, tom: 0.6, crash: 0.28,
  bass: 0.85, chords: 0.3 };

export function synthesize(kit, lane, pitch, sampleRate) {
  const make = (SOUNDS[kit] ?? SOUNDS.boombap)[lane];
  const out = make(sampleRate, pitch ?? 60);
  const top = peak(out);
  if (top > 0) for (let i = 0; i < out.length; i++) out[i] *= PEAKS[lane] / top;
  return out;
}

// A stereo room: decaying, darkened noise with a short gap before it, different in each ear.
export function reverbImpulse(sampleRate, seconds = 2.2) {
  return [101, 202].map(seed => {
    const out = filter(noise(Math.round(sampleRate * seconds), seed), 'lowpass', 5500, 0.7, sampleRate);
    const gap = Math.round(sampleRate * 0.012);
    for (let i = 0; i < out.length; i++) {
      out[i] = i < gap ? 0 : out[i] * fall(i / sampleRate, seconds / 6) * (1 - i / out.length);
    }
    return out;
  });
}

// --- Files -----------------------------------------------------------------------------------------------------

// Finishes a rendered mix. A loop-ready file is exactly the loop's length, with the sound that rings past the end
// folded back onto the start, so it repeats without a gap or a click. Otherwise the file keeps its natural ending,
// trimmed where it falls silent. Either way, the mix is scaled down if it would clip.
export function finishMix(channels, sampleRate, { loopFrames, loopReady = false }) {
  let out;
  if (loopReady) {
    out = channels.map(channel => {
      const loop = channel.slice(0, loopFrames);
      for (let i = loopFrames; i < channel.length; i++) loop[(i - loopFrames) % loopFrames] += channel[i];
      return loop;
    });
  } else {
    let end = channels[0].length;
    while (end > loopFrames && channels.every(channel => Math.abs(channel[end - 1]) < 0.0002)) end--;
    out = channels.map(channel => fadeEnd(channel.slice(0, end), sampleRate, end > loopFrames ? 0.03 : 0.002));
  }
  const top = Math.max(...out.map(peak));
  if (top > 0.98) for (const channel of out) for (let i = 0; i < channel.length; i++) channel[i] *= 0.98 / top;
  return out;
}

// 16-bit PCM WAV: plays on every phone and computer and imports into any music app.
export function encodeWav(channels, sampleRate) {
  const frames = channels[0].length;
  const count = channels.length;
  const dataBytes = frames * count * 2;
  const bytes = new Uint8Array(44 + dataBytes);
  const view = new DataView(bytes.buffer);
  const text = (offset, value) => [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * count * 2, true);
  view.setUint16(32, count * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, dataBytes, true);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < count; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, Math.round(sample < 0 ? sample * 0x8000 : sample * 0x7fff), true);
      offset += 2;
    }
  }
  return bytes;
}

// Standard MIDI file (format 0): drums on channel 10 with General MIDI drum notes, bass on channel 1 and chords on
// channel 2, at the beat's tempo with its swing. Muted lanes are left out.
const GM_DRUMS = { kick: 36, snare: 38, clap: 39, hat: 42, open: 46, perc: 37, tom: 45, crash: 49 };
export function encodeMidi(beat, options = {}) {
  const ppq = 96;
  const { events } = timeline(beat, options);
  const ticks = seconds => Math.round((seconds / (60 / beat.tempo)) * ppq);
  const live = audibleLanes(beat);
  const setup = [
    [0, [0xff, 0x03, ...lengthBytes(beat.name)]],
    [0, [0xff, 0x51, 0x03, ...[16, 8, 0].map(shift => (Math.round(60000000 / beat.tempo) >> shift) & 0xff)]],
    [0, [0xc0, 38]],
    [0, [0xc1, 4]],
  ];
  const messages = [];
  for (const event of events) {
    if (!live.has(event.lane)) continue;
    const channel = event.lane === 'bass' ? 0 : event.lane === 'chords' ? 1 : 9;
    const velocity = Math.round(30 + event.gain * 90);
    const start = ticks(event.time);
    const length = event.dur ? Math.max(1, ticks(event.dur)) : ppq / 8;
    for (const pitch of event.pitches ?? [GM_DRUMS[event.lane]]) {
      messages.push([start, [0x90 | channel, pitch, velocity]]);
      messages.push([start + length, [0x80 | channel, pitch, 0]]);
    }
  }
  // Note-offs sort before note-ons at the same tick, so a repeated note restarts cleanly.
  messages.sort((a, b) => a[0] - b[0] || (a[1][0] & 0xf0) - (b[1][0] & 0xf0));
  const track = [];
  let last = 0;
  for (const [tick, data] of [...setup, ...messages]) {
    track.push(...variableLength(tick - last), ...data);
    last = tick;
  }
  track.push(0, 0xff, 0x2f, 0);
  return new Uint8Array([
    ...ascii('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, (ppq >> 8) & 0xff, ppq & 0xff,
    ...ascii('MTrk'), ...[24, 16, 8, 0].map(shift => (track.length >>> shift) & 0xff), ...track,
  ]);
}

function ascii(value) {
  return [...value].map(char => char.charCodeAt(0));
}

function lengthBytes(value) {
  const data = [...new TextEncoder().encode(value)];
  return [...variableLength(data.length), ...data];
}

function variableLength(value) {
  const bytes = [value & 0x7f];
  for (let rest = value >> 7; rest > 0; rest >>= 7) bytes.unshift((rest & 0x7f) | 0x80);
  return bytes;
}

export function fileName(beat, extension) {
  const slug = beat.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (slug || 'beat') + '-' + beat.tempo + 'bpm.' + extension;
}

// --- Share links -----------------------------------------------------------------------------------------------
// A beat fits in a link: a compact JSON form, as UTF-8, in URL-safe base64. Only lanes with hits are written.

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const chars = [18, 12, 6, 0].map(shift => BASE64[(n >> shift) & 63]);
    out += chars.slice(0, Math.min(4, bytes.length - i + 1)).join('');
  }
  return out;
}

function fromBase64(text) {
  const values = [...text].map(char => BASE64.indexOf(char));
  if (values.some(value => value < 0)) throw new Error('Not a beat link');
  const bytes = [];
  for (let i = 0; i < values.length; i += 4) {
    const n = (values[i] << 18) | ((values[i + 1] ?? 0) << 12) | ((values[i + 2] ?? 0) << 6) | (values[i + 3] ?? 0);
    const count = Math.min(3, values.length - i - 1);
    for (let k = 0; k < count; k++) bytes.push((n >> (16 - 8 * k)) & 255);
  }
  return new Uint8Array(bytes);
}

export function encodeShare(source) {
  const beat = readBeat(source);
  const patterns = {};
  for (const key of PATTERN_KEYS) {
    const pattern = beat.patterns[key];
    const lanes = {};
    for (const lane of LANE_IDS) {
      const steps = pattern.steps[lane].slice(0, beat.length).join('').replace(/0+$/, '');
      if (!steps) continue;
      lanes[lane] = steps;
      if (NOTE_LANES.includes(lane)) {
        const notes = pattern.notes[lane].slice(0, beat.length).map(d => d.toString(36)).join('').replace(/0+$/, '');
        if (notes) lanes[lane + '~'] = notes;
      }
    }
    if (Object.keys(lanes).length) patterns[key] = lanes;
  }
  const mixer = {};
  for (const lane of LANE_IDS) {
    const mix = beat.mixer[lane];
    const fallback = defaultMix(lane);
    const changes = {};
    if (mix.vol !== fallback.vol) changes.v = Math.round(mix.vol * 100);
    if (mix.pan !== fallback.pan) changes.p = Math.round(mix.pan * 100);
    if (mix.mute) changes.m = 1;
    if (mix.solo) changes.s = 1;
    if (Object.keys(changes).length) mixer[lane] = changes;
  }
  const data = {
    v: 1, n: beat.name, k: beat.kit, t: beat.tempo, w: Math.round(beat.swing * 100), y: beat.key, c: beat.scale,
    l: beat.length, r: Math.round(beat.reverb * 100), f: Math.round(beat.lofi * 100), o: Math.round(beat.volume * 100),
    g: beat.song.join(''), m: beat.play === 'song' ? 1 : 0, x: mixer, p: patterns,
  };
  return toBase64(new TextEncoder().encode(JSON.stringify(data)));
}

export function decodeShare(text) {
  try {
    if (typeof text !== 'string' || text.length > 20000) return null;
    const data = JSON.parse(new TextDecoder().decode(fromBase64(text)));
    if (data?.v !== 1) return null;
    const patterns = {};
    for (const key of PATTERN_KEYS) {
      const lanes = data.p?.[key];
      if (!lanes || typeof lanes !== 'object') continue;
      const pattern = emptyPattern();
      for (const lane of LANE_IDS) {
        const steps = typeof lanes[lane] === 'string' ? lanes[lane] : '';
        [...steps.slice(0, STEPS)].forEach((char, i) => { pattern.steps[lane][i] = Number(char) || 0; });
        if (NOTE_LANES.includes(lane) && typeof lanes[lane + '~'] === 'string') {
          [...lanes[lane + '~'].slice(0, STEPS)].forEach((char, i) => { pattern.notes[lane][i] = parseInt(char, 36); });
        }
      }
      patterns[key] = pattern;
    }
    const mixer = {};
    for (const lane of LANE_IDS) {
      const changes = data.x?.[lane] ?? {};
      const fallback = defaultMix(lane);
      mixer[lane] = {
        vol: changes.v === undefined ? fallback.vol : changes.v / 100,
        pan: changes.p === undefined ? fallback.pan : changes.p / 100,
        mute: changes.m === 1,
        solo: changes.s === 1,
      };
    }
    return readBeat({
      name: data.n, kit: data.k, tempo: data.t, swing: Number(data.w) / 100, key: data.y, scale: data.c,
      length: data.l, reverb: Number(data.r) / 100, lofi: Number(data.f) / 100, volume: Number(data.o) / 100,
      song: typeof data.g === 'string' ? [...data.g] : ['A'], play: data.m === 1 ? 'song' : 'pattern', mixer, patterns,
    });
  } catch {
    return null;
  }
}
