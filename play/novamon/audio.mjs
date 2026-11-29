const melodies = {
  home: [60, 64, 67, 72, 69, 67, 64, 67],
  route: [62, 69, 66, 74, 71, 69, 66, 64],
  battle: [57, 57, 60, 64, 62, 60, 55, 64],
  champion: [52, 59, 55, 64, 57, 62, 55, 67],
};

const effects = {
  tap: [75], deal: [60, 69, 76], hit: [45, 40], strong: [46, 57, 65],
  crit: [50, 62, 74], faint: [55, 49, 43], item: [62, 67, 74],
  victory: [60, 64, 67, 72, 76], lose: [60, 57, 53, 48],
};

let context;
let timer;
let track;
let step = 0;
let settings = {};

function tone(note, start, duration, gain, wave = 'triangle') {
  if (!context || !gain) return;
  const sound = context.createOscillator();
  const envelope = context.createGain();
  sound.type = wave;
  sound.frequency.value = 440 * 2 ** ((note - 69) / 12);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + 0.017);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  sound.connect(envelope).connect(context.destination);
  sound.start(start);
  sound.stop(start + duration + 0.01);
}

function beat() {
  if (document.hidden || context?.state !== 'running') return;
  const melody = melodies[track];
  if (!melody) return;
  const note = melody[step % melody.length];
  const now = context.currentTime;
  const volume = settings.music * 0.11;
  tone(note, now, 0.23, volume);
  if (!(step % 2)) tone(melody[0] - 12, now, 0.30, volume * 0.7, 'sine');
  step++;
}

export function setAudio(nextSettings, nextTrack) {
  settings = nextSettings;
  if (track === nextTrack) return;
  track = nextTrack;
  step = 0;
  clearInterval(timer);
  beat();
  timer = setInterval(beat, ['battle', 'champion'].includes(track) ? 220 : 330);
}

export function unlockAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    context ??= new Audio();
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    // Play is independent of audio support.
  }
}

export function cue(name) {
  if (context?.state !== 'running') return;
  const notes = effects[name];
  notes?.forEach((note, i) => tone(note, context.currentTime + i * 0.074, 0.15, settings.sfx * 0.14));
}
