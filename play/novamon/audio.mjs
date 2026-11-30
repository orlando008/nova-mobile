// Web Audio music and effects for Novamon Gym Challenge.
//
// Music is a small step sequencer: each song has a chord chart, a lead melody written in eighth notes, and patterns for
// bass, arpeggio, pad, brass stabs and drums written in sixteenth notes. Notes are scheduled slightly ahead of time on
// the audio clock, so tempo stays steady when the main thread is busy.

const songs = {
  // Title: warm and hopeful, a trainer setting out.
  home: {
    bpm: 96, lead: 'flute', shift: -12, delay: 0.32, arpVoice: 'bell',
    chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G'],
    melody: `E5 - G5 - C6 - B5 A5 | B5 - - - G5 - D5 - | C6 - B5 A5 E5 - A5 - | G5 - - - . . E5 G5 |
             A5 - C6 - F6 - E6 D6 | E6 - - - C6 - G5 - | F5 - A5 - D6 - C6 A5 | B5 - G5 - D5 - - -`,
    bass: ['R.......F...R...'],
    arp: ['0.1.2.3.4.3.2.1.'],
    pad: true,
    drums: [{ k: 'k.......k.k.....', h: '..h...h...h...h.' }],
  },
  // Route, draft and team screens: adventurous and galloping.
  route: {
    bpm: 128, lead: 'square', shift: 0, delay: 0.24, arpVoice: 'pluck',
    chords: ['D', 'C', 'G', 'D', 'Bm', 'G', 'Em', 'A'],
    melody: `A4 - D5 - E5 F#5 - E5 | G5 - - E5 C5 - D5 E5 | D5 - B4 - G4 - B4 D5 | A5 - - - F#5 - E5 - |
             D5 - F#5 - B5 - A5 F#5 | G5 - F#5 G5 B5 - G5 - | E5 - G5 - B5 - A5 G5 | A5 - - - G5 - E5 -`,
    bass: ['R.RRO.RRR.RRF.RR'],
    arp: ['0123432101234321'],
    pad: true,
    drums: [{ k: 'k.....k.k.......', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' }],
    fill: { k: 'k.....k.k.......', s: '....s.......ssss', h: 'h.h.h.h.h.h.....' },
  },
  // Gym battle: urgent, minor, driving.
  battle: {
    bpm: 150, lead: 'saw', shift: 0, delay: 0.2, arpVoice: 'pluck',
    chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E',
             'Dm', 'Am', 'Dm', 'E', 'F', 'G', 'Am', 'E'],
    melody: `A4 - - C5 E5 - D5 C5 | B4 - C5 D5 E5 - - - | F5 - - E5 D5 - C5 - | D5 - - B4 G4 - B4 D5 |
             E5 - - A5 G5 - E5 - | C5 D5 E5 - G5 - A5 - | A5 - G5 F5 E5 - C5 - | B4 - G#4 B4 E5 - D5 - |
             F5 - - E5 D5 - A4 - | C5 - - B4 A4 - E4 - | D5 - F5 - A5 - G5 F5 | E5 - - - G#4 - B4 - |
             C5 - F5 - A5 - G5 F5 | G5 - - D5 B4 - D5 - | E5 - A5 - C6 - B5 A5 | B5 - - - G#5 - E5 -`,
    bass: ['R.O.R.O.R.O.R.OR'],
    arp: ['0.2.3.2.0.2.3.2.', '1.3.4.3.1.3.4.3.'],
    pad: true,
    drums: [{ k: 'k.....k...k.....', s: '....s.......s...', h: 'hhhhhhhhhhhhhhhh' }],
    fill: { k: 'k.....k...k.....', s: '....s.......s.ss', t: '........t.t.....', h: 'hhhhhhhh........' },
  },
  // Champion battle: faster, heavier, harmonic minor, with brass.
  champion: {
    bpm: 168, lead: 'saw', shift: 0, delay: 0.18, arpVoice: 'pluck',
    chords: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B7',
             'C', 'D', 'Bm', 'Em', 'Am', 'C', 'B', 'B7'],
    melody: `E5 - - - B4 - E5 G5 | F#5 - E5 - D#5 - E5 - | G5 - - - C6 - B5 A5 | A5 - F#5 - D5 - F#5 - |
             B5 - - - A5 G5 F#5 G5 | E5 - - - B4 - E5 - | C6 - B5 A5 E5 - A5 - | B4 - D#5 - F#5 - A5 - |
             G5 - - - - - E5 G5 | A5 - - - - - F#5 A5 | B5 - - - - - A5 F#5 | G5 - - - E5 - - - |
             A5 - C6 - E6 - D6 C6 | C6 - - - G5 - E5 - | D#6 - - - B5 - F#5 - | A5 - G5 - F#5 - D#5 -`,
    bass: ['RRRRO.RRRRRRO.RR'],
    arp: ['0.1.2.1.0.1.2.1.'],
    pad: true,
    brass: ['x.....x.....x...'],
    drums: [{ k: 'k.k...k.k.k...k.', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' }],
    fill: { k: 'k.k...k.k.......', s: '....s...ssss.sss', t: '........t.t.t.t.', h: 'h.h.h.h.........' },
    crash: 8,
  },
};

// One-shot stingers, in beats at their own tempo. Each entry: [beat, voice, notes, length in beats].
const stingers = {
  victory: {
    bpm: 132, length: 6,
    events: [
      [0, 'brass', ['G4', 'C5', 'E5'], 0.28], [0.33, 'brass', ['G4', 'C5', 'E5'], 0.28],
      [0.67, 'brass', ['G4', 'C5', 'E5'], 0.28], [1, 'brass', ['A4', 'C5', 'F5'], 0.9],
      [2, 'brass', ['B4', 'D5', 'G5'], 0.9], [3, 'brass', ['C5', 'E5', 'G5', 'C6'], 2.6],
      [1, 'bass', ['F2'], 0.9], [2, 'bass', ['G2'], 0.9], [3, 'bass', ['C2'], 2.6],
      [3, 'bell', ['C6'], 1], [3.25, 'bell', ['E6'], 1], [3.5, 'bell', ['G6'], 1], [3.75, 'bell', ['C7'], 2],
      [0, 'kick'], [1, 'kick'], [2, 'kick'], [3, 'kick'], [3, 'crash'],
      [2.5, 'snare'], [2.625, 'snare'], [2.75, 'snare'], [2.875, 'snare'],
    ],
  },
  lose: {
    bpm: 92, length: 4.5,
    events: [
      [0, 'flute', ['G4'], 0.45], [0.5, 'flute', ['F#4'], 0.45], [1, 'flute', ['F4'], 0.45],
      [1.5, 'flute', ['E4'], 2.6], [1.5, 'pad', ['A3', 'C4', 'E4'], 2.8], [1.5, 'bass', ['A1'], 2.6],
      [0, 'pad', ['C4', 'E4'], 1.4], [0, 'bass', ['C2'], 1.4], [1.5, 'kick'],
    ],
  },
};

const effects = {
  tap: [75], deal: [60, 69, 76], hit: [45, 40], strong: [46, 57, 65],
  crit: [50, 62, 74], faint: [55, 49, 43], item: [62, 67, 74],
  victory: [60, 64, 67, 72, 76], lose: [60, 57, 53, 48],
};

const LOOKAHEAD = 0.15;
const names = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const qualities = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  sus4: [0, 5, 7], sus2: [0, 2, 7], dim: [0, 3, 6],
};

const midiOf = name => {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  return (Number(octave) + 1) * 12 + names[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
};
const hz = note => 440 * 2 ** ((note - 69) / 12);

function parseChord(symbol) {
  const [, letter, accidental, quality] = /^([A-G])([#b]?)(.*)$/.exec(symbol);
  const root = (names[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0) + 12) % 12;
  return { root, intervals: qualities[quality] };
}

// Turns a song into a list of notes for each sixteenth step, once.
function compile(song) {
  if (song.steps) return song;
  const bars = song.chords.length;
  const sixteenth = 60 / song.bpm / 4;
  const steps = Array.from({ length: bars * 16 }, () => []);
  const add = (step, voice, notes, length, level = 1) => steps[step].push({ voice, notes, length: length * sixteenth, level });
  const chordAt = bar => parseChord(song.chords[bar]);

  const tokens = song.melody.split(/[\s|]+/).filter(Boolean);
  tokens.forEach((token, i) => {
    if (token === '-' || token === '.') return;
    let held = 1;
    while (tokens[i + held] === '-') held++;
    add(i * 2, song.lead, [midiOf(token) + song.shift], held * 2 - 0.3);
  });

  for (let bar = 0; bar < bars; bar++) {
    const { root, intervals } = chordAt(bar);
    const base = bar * 16;
    const bassRoot = 36 + root > 43 ? 24 + root : 36 + root;
    const bassNotes = { R: bassRoot, O: bassRoot + 12, F: bassRoot + 7 };
    const bass = song.bass[bar % song.bass.length];
    [...bass].forEach((char, s) => {
      if (!bassNotes[char]) return;
      let gap = 1;
      while (s + gap < 16 && bass[s + gap] === '.') gap++;
      add(base + s, 'bass', [bassNotes[char]], Math.min(gap, 3) * 0.85, s % 4 ? 0.8 : 1);
    });

    const arpRoot = 60 + root > 66 ? 48 + root : 60 + root;
    const arpTone = index => arpRoot + intervals[index % intervals.length] + 12 * Math.floor(index / intervals.length);
    [...song.arp[bar % song.arp.length]].forEach((char, s) => {
      if (char !== '.') add(base + s, song.arpVoice, [arpTone(Number(char))], 1.6, s % 4 ? 0.7 : 1);
    });

    const voicing = intervals.map(interval => {
      let note = 48 + (root + interval) % 12;
      while (note < 55) note += 12;
      return note;
    });
    if (song.pad) add(base, 'pad', voicing, 16);
    song.brass?.[bar % song.brass.length].split('').forEach((char, s) => {
      if (char === 'x') add(base + s, 'brass', voicing.map(n => n + 12), 2.5, 0.8);
    });

    const pattern = song.fill && bar % 8 === 7 ? song.fill : song.drums[bar % song.drums.length];
    const kit = { k: 'kick', s: 'snare', h: 'hat', o: 'open', t: 'tom' };
    for (const [key, line] of Object.entries(pattern)) {
      [...line].forEach((char, s) => {
        if (char !== '.') add(base + s, kit[key], [s ? 45 - (s % 8) : 45], 1, s % 4 ? 0.6 : 1);
      });
    }
    if (song.crash && bar % song.crash === 0) add(base, 'crash', [0], 16, 0.7);
  }
  return Object.assign(song, { steps, sixteenth });
}

// Audio graph: music and effects buses into a gentle compressor, with a tempo-synced echo for the music.
const graphs = new WeakMap();
function graph(ctx) {
  if (graphs.has(ctx)) return graphs.get(ctx);
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -16;
  master.ratio.value = 4;
  master.attack.value = 0.005;
  master.release.value = 0.2;
  master.connect(ctx.destination);
  const music = ctx.createGain();
  const sfx = ctx.createGain();
  music.connect(master);
  sfx.connect(master);
  const send = ctx.createGain();
  const delay = ctx.createDelay(1);
  const feedback = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  feedback.gain.value = 0.32;
  send.connect(delay).connect(tone).connect(feedback).connect(delay);
  tone.connect(music);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = seed / 1073741823.5 - 1;
  }
  const result = { music, sfx, send, delay, noise };
  graphs.set(ctx, result);
  return result;
}

function envelope(ctx, t, attack, peak, sustain, end, release) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak * sustain, 0.0001), t + attack + 0.12);
  gain.gain.setValueAtTime(Math.max(peak * sustain, 0.0001), end);
  gain.gain.exponentialRampToValueAtTime(0.0001, end + release);
  return gain;
}

function osc(ctx, type, frequency, t, stop, detune = 0) {
  const node = ctx.createOscillator();
  node.type = type;
  node.frequency.value = frequency;
  node.detune.value = detune;
  node.start(t);
  node.stop(stop);
  return node;
}

function lowpass(ctx, frequency, q = 0.7) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = frequency;
  filter.Q.value = q;
  return filter;
}

function noiseHit(ctx, out, t, type, frequency, decay, level, q = 0.8) {
  const { noise } = graph(ctx);
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  source.connect(filter).connect(gain).connect(out);
  source.start(t, Math.random() * 0.5);
  source.stop(t + decay + 0.02);
}

const voices = {
  // Melody voices: two detuned oscillators through a filter, with a delayed vibrato on long notes.
  lead(ctx, out, send, t, note, length, level, { types, cutoff, gain, sendLevel, attack = 0.012 }) {
    const end = t + length;
    const amp = envelope(ctx, t, attack, gain * level, 0.75, end, 0.09);
    const filter = lowpass(ctx, cutoff * 0.5, 1.2);
    filter.frequency.setValueAtTime(cutoff * 0.5, t);
    filter.frequency.exponentialRampToValueAtTime(cutoff, t + 0.04);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.7, t + 0.3);
    const vibrato = osc(ctx, 'sine', 5.6, t, end + 0.12);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.setValueAtTime(0, t + 0.22);
    depth.gain.linearRampToValueAtTime(length > 0.35 ? 9 : 0, t + 0.5);
    vibrato.connect(depth);
    types.forEach((type, i) => {
      const source = osc(ctx, type, hz(note), t, end + 0.12, i ? 7 : -4);
      depth.connect(source.detune);
      source.connect(filter);
    });
    filter.connect(amp).connect(out);
    const wet = ctx.createGain();
    wet.gain.value = sendLevel;
    amp.connect(wet).connect(send);
  },
  square: (ctx, out, send, t, n, l, v) => voices.lead(ctx, out, send, t, n, l, v,
    { types: ['square', 'square'], cutoff: 3400, gain: 0.085, sendLevel: 0.5 }),
  saw: (ctx, out, send, t, n, l, v) => voices.lead(ctx, out, send, t, n, l, v,
    { types: ['sawtooth', 'square'], cutoff: 3000, gain: 0.08, sendLevel: 0.45 }),
  flute: (ctx, out, send, t, n, l, v) => voices.lead(ctx, out, send, t, n, l, v,
    { types: ['triangle', 'sine'], cutoff: 4000, gain: 0.2, sendLevel: 0.6, attack: 0.03 }),

  bell(ctx, out, send, t, note, length, level) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.07 * level, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    osc(ctx, 'triangle', hz(note), t, t + 0.95).connect(amp);
    const shimmer = ctx.createGain();
    shimmer.gain.value = 0.35;
    osc(ctx, 'sine', hz(note) * 3, t, t + 0.95).connect(shimmer).connect(amp);
    amp.connect(out);
    amp.connect(send);
  },
  pluck(ctx, out, send, t, note, length, level) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.05 * level, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    const filter = lowpass(ctx, 5000);
    filter.frequency.setValueAtTime(5000, t);
    filter.frequency.exponentialRampToValueAtTime(700, t + 0.18);
    osc(ctx, 'sawtooth', hz(note) * 2, t, t + 0.25).connect(filter).connect(amp).connect(out);
    amp.connect(send);
  },
  pad(ctx, out, send, t, note, length) {
    const end = t + length;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(0.022, t + Math.min(0.35, length / 3));
    amp.gain.setValueAtTime(0.022, end - 0.05);
    amp.gain.linearRampToValueAtTime(0.0001, end + 0.25);
    const filter = lowpass(ctx, 1300);
    osc(ctx, 'sawtooth', hz(note), t, end + 0.3, -9).connect(filter);
    osc(ctx, 'sawtooth', hz(note), t, end + 0.3, 9).connect(filter);
    filter.connect(amp).connect(out);
  },
  brass(ctx, out, send, t, note, length, level = 1) {
    const end = t + length;
    const amp = envelope(ctx, t, 0.03, 0.05 * level, 0.8, end, 0.14);
    const filter = lowpass(ctx, 500, 1.5);
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.exponentialRampToValueAtTime(3200, t + 0.07);
    filter.frequency.exponentialRampToValueAtTime(1600, t + 0.4);
    osc(ctx, 'sawtooth', hz(note), t, end + 0.2, -6).connect(filter);
    osc(ctx, 'sawtooth', hz(note), t, end + 0.2, 6).connect(filter);
    filter.connect(amp).connect(out);
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    amp.connect(wet).connect(send);
  },
  bass(ctx, out, send, t, note, length, level) {
    const end = t + length;
    const amp = envelope(ctx, t, 0.006, 0.2 * level, 0.6, end, 0.05);
    const filter = lowpass(ctx, 300, 4);
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(320, t + 0.12);
    osc(ctx, 'sawtooth', hz(note), t, end + 0.08).connect(filter);
    filter.connect(amp);
    const sub = ctx.createGain();
    sub.gain.value = 0.9;
    osc(ctx, 'sine', hz(note), t, end + 0.08).connect(sub).connect(amp);
    amp.connect(out);
  },
  kick(ctx, out, send, t, note, length, level = 1) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.55 * level, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    const body = osc(ctx, 'sine', 150, t, t + 0.34);
    body.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    body.connect(amp).connect(out);
  },
  snare(ctx, out, send, t, note, length, level = 1) {
    noiseHit(ctx, out, t, 'bandpass', 1900, 0.17, 0.32 * level);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.16 * level, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    const body = osc(ctx, 'triangle', 190, t, t + 0.11);
    body.frequency.exponentialRampToValueAtTime(140, t + 0.1);
    body.connect(amp).connect(out);
  },
  hat: (ctx, out, send, t, note, length, level = 1) => noiseHit(ctx, out, t, 'highpass', 7500, 0.045, 0.1 * level),
  open: (ctx, out, send, t, note, length, level = 1) => noiseHit(ctx, out, t, 'highpass', 6500, 0.28, 0.08 * level),
  crash: (ctx, out, send, t, note, length, level = 1) => noiseHit(ctx, out, t, 'highpass', 4000, 1.6, 0.11 * level, 0.5),
  tom(ctx, out, send, t, note, length, level = 1) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.35 * level, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    const body = osc(ctx, 'sine', hz(note), t, t + 0.28);
    body.frequency.exponentialRampToValueAtTime(hz(note) * 0.6, t + 0.24);
    body.connect(amp).connect(out);
  },
};

function playStep(ctx, song, step, t) {
  const { music, send } = graph(ctx);
  for (const { voice, notes, length, level } of song.steps[step]) {
    notes.forEach(note => voices[voice](ctx, music, send, t, note, length, level));
  }
}

function playStinger(ctx, name, t) {
  const stinger = stingers[name];
  const beat = 60 / stinger.bpm;
  const { music, send } = graph(ctx);
  for (const [at, voice, notes = ['A2'], length = 1] of stinger.events) {
    notes.forEach(note => voices[voice](ctx, music, send, t + at * beat, midiOf(note), length * beat, 1));
  }
  return stinger.length * beat;
}

function syncDelay(ctx, song, t) {
  const { delay, send } = graph(ctx);
  delay.delayTime.setValueAtTime(song.sixteenth * 3, t);
  send.gain.setValueAtTime(song.delay, t);
}

// Live playback.
let context;
let timer;
let track;
let settings = {};
let step = 0;
let nextTime;
let holdUntil = 0;

function pump() {
  if (!context || context.state !== 'running') return;
  const song = songs[track];
  const now = context.currentTime;
  if (!song || document.hidden) {
    nextTime = undefined;
    return;
  }
  compile(song);
  if (nextTime === undefined || nextTime < now - 0.1) {
    nextTime = Math.max(now + 0.05, holdUntil);
    syncDelay(context, song, now);
  }
  while (nextTime < now + LOOKAHEAD) {
    playStep(context, song, step, nextTime);
    nextTime += song.sixteenth;
    step = (step + 1) % song.steps.length;
  }
}

function applyVolume() {
  if (!context) return;
  const { music } = graph(context);
  music.gain.setTargetAtTime((settings.music ?? 0) * 1.4, context.currentTime, 0.05);
}

export function setAudio(nextSettings, nextTrack = track) {
  settings = nextSettings;
  applyVolume();
  if (track === nextTrack) return;
  track = nextTrack;
  step = 0;
  nextTime = undefined;
  timer ??= setInterval(pump, 30);
  pump();
}

export function unlockAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!context) {
      context = new Audio();
      applyVolume();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    // Play is independent of audio support.
  }
}

function tone(note, start, duration, gain) {
  const sound = context.createOscillator();
  const amp = context.createGain();
  sound.type = 'triangle';
  sound.frequency.value = hz(note);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.017);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  sound.connect(amp).connect(graph(context).sfx);
  sound.start(start);
  sound.stop(start + duration + 0.01);
}

export function cue(name) {
  if (context?.state !== 'running') return;
  if (stingers[name] && settings.music > 0) {
    const now = context.currentTime + 0.03;
    holdUntil = now + playStinger(context, name, now);
    nextTime = undefined;
    step = 0;
    return;
  }
  const volume = (settings.sfx ?? 0) * 0.14;
  if (!volume) return;
  effects[name]?.forEach((note, i) => tone(note, context.currentTime + i * 0.074, 0.15, volume));
}

// Renders a song or stinger into any AudioContext (an OfflineAudioContext for previews and checks).
export function renderMusic(ctx, name, seconds) {
  graph(ctx).music.gain.value = 0.45;
  if (stingers[name]) return playStinger(ctx, name, 0.05);
  const song = compile(songs[name]);
  syncDelay(ctx, song, 0);
  const count = Math.min(Math.ceil(seconds / song.sixteenth), song.steps.length * 4);
  for (let i = 0; i < count; i++) playStep(ctx, song, i % song.steps.length, 0.05 + i * song.sixteenth);
  return count * song.sixteenth;
}

export const musicTracks = [...Object.keys(songs), ...Object.keys(stingers)];
