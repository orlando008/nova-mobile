// The original NOVA-16 scores, orchestrated for the workshop, the winding world, and the orrery.
const tracks = {
  title: [['marco', 9, 12], ['marco2', 9, 12]],
  shop: [['marco', 9, 12], ['menuet', 8, 0], ['soldiers', 6, 0]],
  lullaby: [['lullaby', 22, 0], ['lullaby', 24, 0]],
  world: [['troldhaugen', 9, 0], ['mountain', 13, 12], ['marco2', 9, 12]],
  stars: [['clair', 12, 0], ['arabesque', 15, 0], ['marco', 11, 12]],
  rust: [['dwarfs', 5, 0]],
  dominion: [['canon', 12, 0], ['marco2', 10, 12]],
  rest: [['gymno', 28, 0], ['marco', 12, 12]],
};

const arrangements = {
  title: { parts: ['box', 'cello', 'felt', 'pluck'], levels: [.26, .16, .11, .11], space: 'room', wet: .22 },
  shop: { parts: ['box', 'pluck', 'felt', 'pluck'], levels: [.27, .21, .13, .10], space: 'room', wet: .16 },
  lullaby: { parts: ['box', 'cello', 'strings', 'felt'], levels: [.22, .15, .11, .12], space: 'room', wet: .27 },
  world: { parts: ['pluck', 'cello', 'felt', 'pluck'], levels: [.30, .24, .14, .15], space: 'hall', wet: .21 },
  stars: { parts: ['glass', 'felt', 'strings', 'felt'], levels: [.25, .26, .12, .11], space: 'hall', wet: .32 },
  rust: { parts: ['felt', 'cello', 'pluck', 'cello'], levels: [.31, .24, .15, .12], space: 'room', wet: .17 },
  dominion: { parts: ['glass', 'cello', 'strings', 'box'], levels: [.23, .25, .14, .13], space: 'hall', wet: .29 },
  rest: { parts: ['felt', 'cello', 'felt', 'box'], levels: [.28, .17, .13, .10], space: 'hall', wet: .25 },
};

const pan = [-.08, .07, -.36, .33];
const sampleRate = 22050;
const floorGain = .0001;
const backgroundMusicGain = .16;
const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

// Each resonant mode has a frequency ratio, strike level, and decay time in seconds.
const instruments = {
  box: {
    attack: .007, release: .62, time: 2.8, noise: .035,
    modes: [[1, .78, .67], [2.004, .21, .32], [3.007, .13, .16], [4.17, .12, .078], [6.39, .105, .044], [8.91, .055, .026]],
  },
  pluck: {
    attack: .009, release: .19, time: 2.4, noise: .048,
    modes: [[1, .70, .56], [2, .33, .27], [3.003, .24, .15], [4.01, .13, .10], [5.018, .10, .068], [7.03, .06, .038]],
  },
  felt: {
    attack: .014, release: .48, time: 3.8, noise: .023,
    modes: [[1, .80, 1.12], [1.0019, .19, .78], [2.002, .28, .47], [3.009, .15, .26], [4.024, .081, .16], [6.051, .043, .075]],
  },
  cello: {
    attack: .067, release: .24, time: 5.8, noise: .015,
    modes: [[1, .65, 4.2], [1.002, .24, 3.1], [2, .28, 2.6], [3, .17, 1.9], [4, .10, .84], [6, .047, .68]],
  },
  strings: {
    attack: .18, release: .57, time: 5.8, noise: .008,
    modes: [[1, .56, 4.2], [.9973, .23, 4.4], [1.0026, .24, 4.8], [2, .18, 2.8], [3, .09, 1.5], [4, .046, .78]],
  },
  glass: {
    attack: .012, release: .79, time: 3.6, noise: .013,
    modes: [[1, .75, .97], [1.0025, .16, .61], [2.007, .23, .50], [2.756, .12, .25], [4.09, .077, .135], [5.414, .045, .067]],
  },
};

const cues = {
  cog: [91], buy: [79, 84], wind: [69, 73, 76], moth: [88, 93],
  invent: [72, 76, 79, 84], mile: [76, 79, 84], act: [60, 67, 72, 76],
  place: [67, 72, 76], solve: [72, 76, 84], wrong: [64, 63], no: [48], rust: [50, 47],
};

function noise(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

/** Render a few root samples locally, then let the browser transpose and mix them. */
function instrumentBuffer(context, instrument, root) {
  const { modes, time, noise: strike } = instruments[instrument];
  const buffer = context.createBuffer(1, Math.ceil(sampleRate * time), sampleRate);
  const samples = buffer.getChannelData(0);
  const fundamental = frequency(root);
  const random = noise(root + instrument.length * 127);

  for (const [i, [ratio, gain, decay]] of modes.entries()) {
    const hz = fundamental * ratio;
    if (hz > sampleRate * .37) continue;
    const increment = 2 * Math.PI * hz / sampleRate;
    const damping = Math.exp(-1 / (decay * sampleRate));
    const limit = Math.min(samples.length, Math.ceil(decay * 9 * sampleRate));
    let amplitude = gain;
    let phase = i * .42;
    for (let j = 0; j < limit; j++) {
      samples[j] += Math.sin(phase) * amplitude;
      phase += increment;
      amplitude *= damping;
    }
  }

  let peak = .5;
  let previous = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    const n = random();
    const transient = t < .055 ? (n - previous) * strike * Math.exp(-t * 89) : 0;
    previous = n;
    // A short raised-cosine edge keeps starts and the sample's natural end quiet.
    const edge = Math.min(1, t / .004, (time - t) / .025);
    const window = .5 - .5 * Math.cos(Math.PI * Math.max(0, edge));
    samples[i] = (samples[i] + transient) * window;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const scale = .82 / peak;
  for (let i = 0; i < samples.length; i++) samples[i] *= scale;
  return buffer;
}

function impulseResponse(context, space) {
  // ConvolverNode requires its impulse buffer to use the audio context’s sample rate.
  const rate = context.sampleRate;
  const duration = space === 'hall' ? 1.9 : .83;
  const decay = space === 'hall' ? 3.1 : 5.2;
  const impulse = context.createBuffer(2, Math.ceil(rate * duration), rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    const random = noise(3727 + channel * 97);
    const preDelay = (.017 + channel * .006) * rate;
    let low = 0;
    for (let i = Math.ceil(preDelay); i < samples.length; i++) {
      const n = random();
      low += .23 * (n - low);
      const position = (i - preDelay) / (samples.length - preDelay);
      samples[i] = (low * .84 + n * .16) * Math.min(1, position * 95) * (1 - position) ** decay;
    }
    for (const [delay, level] of [[.033, .19], [.058, -.12], [.081, .09], [.129, .063]]) {
      const sample = Math.round((delay + channel * .007) * rate);
      samples[sample] += level;
    }
  }
  return impulse;
}

function makePlaylist(name, scores) {
  const mix = arrangements[name];
  const notes = [];
  let length = 0;
  for (const [piece, speed, transpose] of tracks[name]) {
    const { length: rows, notes: score } = scores[piece];
    const secondsPerRow = speed / 60;
    let count = 0;
    for (const [row, sourcePitch, beats, voice] of score) {
      const mainTheme = piece === 'marco' || piece === 'marco2';
      const limitPitch = sourcePitch + (voice === 0 ? transpose : 0);
      const pitch = limitPitch < 36 ? limitPitch + 12 : limitPitch > 88 ? limitPitch - 12 : limitPitch;
      const phrase = Math.sin((row / rows) * 2 * Math.PI - .7) * .09;
      const downbeat = row % (piece === 'menuet' || mainTheme ? 12 : 16) === 0;
      const human = ((row * 79 + voice * 53 + count * 17) % 31) / 1000;
      const timing = voice > 1 ? .014 : voice === 1 ? .006 : 0;
      const warmFinalTheme = mainTheme && name === 'stars';
      const instrument = warmFinalTheme && voice === 0 ? 'box' : mix.parts[voice];
      notes.push({
        at: length + row * secondsPerRow + timing + human * .45,
        duration: Math.max(.10, beats * secondsPerRow * (voice === 1 ? .87 : .96)),
        pitch,
        instrument,
        voice,
        level: mix.levels[voice] * (downbeat ? 1.08 : .94) * (1 + phrase + (human - .015) * 3),
      });
      count++;
    }
    // Leave space for the last chord's tail before the next piece.
    length += rows * secondsPerRow + (name === 'rust' ? .45 : 1.15);
  }
  notes.sort((a, b) => a.at - b.at);
  return { notes, length };
}

export function createAudio() {
  let context;
  let scores;
  let music;
  let effects;
  let requested = null;
  let playing = null;
  let interrupted = null;
  let musicOn = true;
  let effectsOn = true;
  const banks = new Map();
  const reverbs = new Map();

  function sample(instrument, pitch) {
    const root = Math.round(pitch / 8) * 8;
    const key = instrument + root;
    if (!banks.has(key)) banks.set(key, instrumentBuffer(context, instrument, root));
    return { buffer: banks.get(key), speed: 2 ** ((pitch - root) / 12) };
  }

  function convolver(space) {
    if (!reverbs.has(space)) {
      const node = context.createConvolver();
      node.buffer = impulseResponse(context, space);
      node.connect(music);
      reverbs.set(space, node);
    }
    return reverbs.get(space);
  }

  function playSample(destination, instrument, pitch, time, duration, level) {
    const { attack, release } = instruments[instrument];
    const note = sample(instrument, pitch);
    const source = context.createBufferSource();
    const envelope = context.createGain();
    const peak = Math.max(level, floorGain * 2);
    const down = time + Math.max(duration, attack + .012);
    source.buffer = note.buffer;
    source.playbackRate.value = note.speed;
    envelope.gain.setValueAtTime(floorGain, time);
    envelope.gain.exponentialRampToValueAtTime(peak, time + attack);
    envelope.gain.exponentialRampToValueAtTime(peak * .78, down);
    envelope.gain.exponentialRampToValueAtTime(floorGain, down + release);
    source.connect(envelope);
    envelope.connect(destination);
    source.start(time);
    source.stop(down + release);
    source.onended = () => { source.disconnect(); envelope.disconnect(); };
  }

  function playEffect(pitch, time, volume) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const frequency = 440 * 2 ** ((pitch - 69) / 12);
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + .19);
    oscillator.connect(envelope).connect(effects);
    oscillator.start(time);
    oscillator.stop(time + .19);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }

  function playNotes() {
    if (!musicOn || !playing || context?.state !== 'running') return;
    const { notes, voices, length } = playing;
    const now = context.currentTime;
    if (playing.origin + notes[playing.index].at < now - .035) {
      // Align after a mute, sleep, or missed timer without playing the overdue notes in a burst.
      playing.origin += Math.floor((now - playing.origin) / length) * length;
      playing.index = notes.findIndex(note => playing.origin + note.at >= now);
      if (playing.index < 0) { playing.index = 0; playing.origin += length; }
    }
    while (playing.origin + notes[playing.index].at <= now + .21) {
      const note = notes[playing.index];
      playSample(voices[note.voice], note.instrument, note.pitch,
        Math.max(now + .003, playing.origin + note.at), note.duration, note.level);
      if (++playing.index === notes.length) { playing.index = 0; playing.origin += length; }
    }
  }

  function beginTrack(name, offset = 0) {
    const now = context.currentTime;
    if (playing) {
      const { bus, send, voices } = playing;
      bus.gain.setTargetAtTime(0, now, .14);
      setTimeout(() => { bus.disconnect(); send.disconnect(); voices.forEach(voice => voice.disconnect()); }, 800);
      playing = null;
    }
    if (!scores || !Object.hasOwn(tracks, name)) return;

    const mix = arrangements[name];
    const bus = context.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.setTargetAtTime(.87, now, .14);
    bus.connect(music);
    const send = context.createGain();
    send.gain.value = mix.wet;
    bus.connect(send);
    send.connect(convolver(mix.space));
    const voices = pan.map(position => {
      const voice = typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : context.createGain();
      if (voice.pan) voice.pan.value = position;
      voice.connect(bus);
      return voice;
    });

    const { notes, length } = makePlaylist(name, scores);
    let index = notes.findIndex(note => note.at >= offset);
    let origin = now + .04 - offset;
    if (index < 0) { index = 0; origin += length; }
    playing = { name, bus, send, voices, notes, length, origin, index };
    playNotes();
  }

  return {
    setScores(data) {
      scores = data;
      if (context) beginTrack(requested);
    },
    unlock() {
      if (!context) {
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (!Audio) return;
        try { context = new Audio(); } catch { return; }
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.knee.value = 11;
        limiter.ratio.value = 3;
        limiter.attack.value = .012;
        limiter.release.value = .23;
        limiter.connect(context.destination);
        const warmth = context.createBiquadFilter();
        warmth.type = 'lowpass';
        warmth.frequency.value = 6900;
        warmth.Q.value = .32;
        warmth.connect(limiter);

        music = context.createGain();
        effects = context.createGain();
        music.gain.value = musicOn ? backgroundMusicGain : 0;
        effects.gain.value = Number(effectsOn);
        music.connect(warmth);
        effects.connect(limiter);
        beginTrack(requested);
        setInterval(playNotes, 80);
      }
      if (context.state === 'suspended' || context.state === 'interrupted') {
        context.resume().then(playNotes).catch(() => {});
      }
    },
    track(name) {
      if (requested === name) return;
      requested = name;
      if (!context) return;
      if (name === null && playing) {
        const offset = Math.max(0, context.currentTime - playing.origin) % playing.length;
        interrupted = { name: playing.name, offset };
      }
      const offset = name === interrupted?.name ? interrupted.offset : 0;
      if (name !== null) interrupted = null;
      beginTrack(name, offset);
    },
    configure(settings) {
      musicOn = settings.music;
      effectsOn = settings.effects;
      if (context) {
        music.gain.setTargetAtTime(musicOn ? backgroundMusicGain : 0, context.currentTime, .035);
        effects.gain.setTargetAtTime(Number(effectsOn), context.currentTime, .035);
        if (musicOn) playNotes();
      }
    },
    cue(name) {
      if (!effectsOn || context?.state !== 'running' || !Object.hasOwn(cues, name)) return;
      cues[name].forEach((pitch, index) => {
        playEffect(pitch, context.currentTime + index * .052, name === 'cog' ? .045 : .085);
      });
    },
  };
}
