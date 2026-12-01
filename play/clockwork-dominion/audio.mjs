// The NOVA-16 scores, played with a soft music box, plucked bass, and sustained inner voices.
const tracks = {
  title: [['marco', 9, 12], ['marco2', 9, 12]],
  shop: [['soldiers', 6, 0], ['menuet', 8, 0], ['marco', 9, 12]],
  lullaby: [['lullaby', 22, 0], ['lullaby', 22, 0]],
  world: [['mountain', 13, 12], ['troldhaugen', 8, 0], ['marco2', 9, 12]],
  stars: [['clair', 12, 0], ['arabesque', 15, 0], ['marco', 9, 12]],
  rust: [['dwarfs', 4, 0]],
  dominion: [['canon', 12, 0], ['marco2', 10, 12]],
  rest: [['gymno', 28, 0], ['marco', 12, 12]],
};
const cues = {
  cog: [91], buy: [79, 84], wind: [69, 73, 76], moth: [88, 93],
  invent: [72, 76, 79, 84], mile: [76, 79, 84], act: [60, 67, 72, 76],
  place: [67, 72, 76], solve: [72, 76, 84], wrong: [64, 63], no: [48], rust: [50, 47],
};

export function createAudio(scores) {
  let context;
  let music;
  let effects;
  let selected = null;
  let sequence = [];
  let index = 0;
  let origin = 0;
  let length = 0;
  let musicOn = true;
  let effectsOn = true;
  let trackBus;

  function tone(destination, pitch, time, duration, volume, voice) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = voice === 1 ? 'triangle' : 'sine';
    const frequency = 440 * 2 ** ((pitch - 69) / 12);
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(envelope).connect(destination);
    oscillator.start(time);
    oscillator.stop(time + duration);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }

  function playNotes() {
    if (context?.state !== 'running' || !musicOn || !sequence.length) return;
    const now = context.currentTime;
    if (origin + sequence[index].at < now - 0.7) {
      // A sleeping tab can miss the scheduler. Resume at the next note in the loop.
      origin += Math.floor((now - origin) / length) * length;
      index = sequence.findIndex(note => origin + note.at >= now);
      if (index < 0) { index = 0; origin += length; }
    }
    while (origin + sequence[index].at <= now + 0.25) {
      const { pitch, at, duration, voice } = sequence[index];
      const start = Math.max(now, origin + at);
      const gain = [0.09, 0.045, 0.025, 0.022][voice];
      tone(trackBus, pitch, start, duration, gain, voice);
      if (voice === 0) tone(trackBus, pitch + 12, start, 0.11, gain * 0.16, voice);
      if (++index === sequence.length) { index = 0; origin += length; }
    }
  }

  function beginTrack() {
    const now = context.currentTime;
    if (trackBus) {
      const old = trackBus;
      old.gain.cancelScheduledValues(now);
      old.gain.setTargetAtTime(0, now, .06);
      setTimeout(() => old.disconnect(), 300);
    }
    trackBus = context.createGain();
    trackBus.gain.setValueAtTime(0, now);
    trackBus.gain.setTargetAtTime(0.72, now, .08);
    trackBus.connect(music);
    sequence = [];
    length = 0;
    for (const [name, speed, transpose] of tracks[selected] ?? []) {
      const section = scores[name];
      const beat = speed / 60;
      for (const [row, pitch, beats, voice] of section.notes) {
        sequence.push({
          at: length + row * beat, pitch: pitch + (voice === 0 ? transpose : 0), voice,
          duration: voice === 0 ? Math.min(1.4, Math.max(.22, beats * beat + .1)) : Math.max(.15, beats * beat + .08),
        });
      }
      length += section.length * beat;
    }
    if (selected === 'shop' || selected === 'world' || selected === 'stars') length += 12;
    index = 0;
    origin = now + .03;
    playNotes();
  }

  return {
    unlock() {
      if (!context) {
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (!Audio) return;
        try { context = new Audio(); } catch { return; }
        music = context.createGain();
        effects = context.createGain();
        music.gain.value = Number(musicOn);
        effects.gain.value = Number(effectsOn);
        music.connect(context.destination);
        effects.connect(context.destination);
        beginTrack();
        setInterval(playNotes, 100);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    },
    track(name) {
      if (selected === name) return;
      selected = name;
      if (context) beginTrack();
    },
    configure(settings) {
      musicOn = settings.music;
      effectsOn = settings.effects;
      if (context) {
        music.gain.setTargetAtTime(Number(musicOn), context.currentTime, 0.025);
        effects.gain.setTargetAtTime(Number(effectsOn), context.currentTime, 0.025);
        if (musicOn) playNotes();
      }
    },
    cue(name) {
      if (!effectsOn || context?.state !== 'running' || !cues[name]) return;
      cues[name].forEach((pitch, index) => {
        tone(effects, pitch, context.currentTime + index * 0.052, 0.19, name === 'cog' ? .045 : .085, 0);
      });
    },
  };
}
