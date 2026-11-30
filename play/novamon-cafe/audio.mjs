const chords = [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 53, 57, 60, 64], [43, 50, 55, 59, 62]];
const melody = [[76, 74, 72], [72, 71, 67], [69, 72, 76], [74, 71, 67]];
const effects = {
  tap: [69], place: [64, 69], rush: [57, 65, 73], served: [76, 81],
  friend: [67, 72, 76, 79], level: [60, 64, 67, 72, 76], build: [55, 60, 64, 67],
  golden: [60, 67, 72, 74, 76, 79, 84, 88],
};
const nightChords = [[45, 52, 55, 60, 64], [41, 48, 53, 57, 60], [43, 50, 53, 57, 62], [40, 47, 52, 55, 62]];
const nightMelody = [[72, 76, 74], [69, 72, 67], [71, 74, 69], [67, 71, 64]];
let nightTheme = false;
let context;
let music;
let sounds;
let brush;
let timer;
let next;
let beat = 0;
let settings = {};
let active = false;

function tone(bus, note, time, duration, volume, type = 'triangle') {
  const voice = context.createOscillator();
  const amp = context.createGain();
  voice.type = type;
  voice.frequency.value = 440 * 2 ** ((note - 69) / 12);
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(volume, time + 0.025);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  voice.connect(amp).connect(bus);
  voice.start(time);
  voice.stop(time + duration + 0.02);
}

function brushHit(time) {
  const grain = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const amp = context.createGain();
  grain.buffer = brush;
  filter.type = 'highpass';
  filter.frequency.value = 3400;
  amp.gain.setValueAtTime(0.045, time);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
  grain.connect(filter).connect(amp).connect(music);
  grain.start(time);
}

function schedule() {
  if (context?.state !== 'running' || document.hidden || !active) {
    next = undefined;
    return;
  }
  if (next === undefined || next < context.currentTime) next = context.currentTime + 0.03;
  while (next < context.currentTime + 0.14) {
    const chart = nightTheme ? nightChords : chords;
    const tune = nightTheme ? nightMelody : melody;
    const bar = Math.floor(beat / 4) % chart.length;
    const chord = chart[bar];
    const step = beat % 4;
    if (step === 0 || step === 2) {
      tone(music, chord[0] - (step === 0 ? 0 : 5), next, 0.53, 0.19, 'sine');
      chord.slice(1).forEach((note, i) => tone(music, note, next + i * 0.018, nightTheme ? 1.65 : 1.1, 0.042));
    }
    if (step && (bar + step) % 4 !== 0) tone(music, tune[bar][step - 1], next + 0.11, 0.45, 0.07, 'sine');
    if (!nightTheme && step % 2) brushHit(next + 0.065);
    beat++;
    next += 60 / (nightTheme ? 68 : 84);
  }
}

export function setAudio(newSettings, playing = active, night = nightTheme) {
  settings = newSettings;
  active = playing;
  if (night !== nightTheme) {
    nightTheme = night;
    next = undefined;
    beat = 0;
  }
  if (!context) return;
  music.gain.setTargetAtTime(active ? settings.music * 0.75 : 0, context.currentTime, 0.05);
  sounds.gain.setTargetAtTime(settings.sfx * 0.45, context.currentTime, 0.05);
}

export function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!context) {
      context = new Audio();
      const master = context.createDynamicsCompressor();
      master.connect(context.destination);
      music = context.createGain();
      sounds = context.createGain();
      music.connect(master);
      sounds.connect(master);
      brush = context.createBuffer(1, Math.ceil(context.sampleRate * 0.16), context.sampleRate);
      let seed = 7;
      const channel = brush.getChannelData(0);
      for (let i = 0; i < channel.length; i++) {
        seed = (seed * 16807) % 2147483647;
        channel[i] = seed / 1073741823.5 - 1;
      }
      setAudio(settings);
      timer ??= setInterval(schedule, 50);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    // Audio support is optional.
  }
}

export function cue(name) {
  if (context?.state !== 'running' || !settings.sfx) return;
  effects[name]?.forEach((note, index) => tone(sounds, note, context.currentTime + 0.015 + index * 0.085, 0.29, 0.13));
}
