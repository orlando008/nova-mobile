// A quiet three-voice score. Each site changes the harmony and melodic contour.
const progressions = [
  [
    [50, 57, 62, 65, 69],
    [46, 53, 60, 65, 69],
    [48, 55, 62, 64, 67],
    [45, 52, 59, 62, 65],
  ],
  [
    [48, 55, 62, 63, 70],
    [44, 51, 58, 63, 67],
    [46, 53, 60, 65, 68],
    [43, 50, 57, 62, 65],
  ],
  [
    [41, 48, 55, 56, 63],
    [37, 44, 51, 56, 60],
    [39, 46, 53, 58, 62],
    [36, 43, 50, 55, 58],
  ],
];
const lines = [
  [2, 4, 3, 2, 1, 3, 4, 2],
  [3, 2, 1, 4, 2, 3, 2, 1],
  [1, 3, 2, 4, 3, 1, 2, 3],
];
export function createAudio() {
  let ctx,
    master,
    timer,
    site = 0,
    beat = 0,
    enabled = true;
  function wake() {
    if (!enabled) return;
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (!master) {
        master = ctx.createGain();
        master.gain.value = 0.22;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {
      /* Audio is optional on browsers without Web Audio. */
    }
  }
  function tone(note, duration, level, delay = 0, type = 'sine', attack = 0.03) {
    if (!ctx || !enabled || ctx.state !== 'running') return;
    const start = ctx.currentTime + delay,
      end = start + duration;
    const voice = ctx.createOscillator(),
      envelope = ctx.createGain();
    voice.type = type;
    voice.frequency.value = 440 * 2 ** ((note - 69) / 12);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(level, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    voice.connect(envelope);
    envelope.connect(master);
    voice.start(start);
    voice.stop(end + 0.03);
    voice.onended = () => {
      voice.disconnect();
      envelope.disconnect();
    };
  }
  function phrase() {
    const harmony = progressions[site][Math.floor(beat / 8) % 4];
    if (beat % 8 === 0) {
      tone(harmony[0] - 12, 3.8, 0.14, 0, 'sine', 0.45);
      tone(harmony[2], 3.6, 0.048, 0.15, 'triangle', 0.6);
    }
    if (beat % 3 !== 1) tone(harmony[lines[site][beat % 8]] + 12, 1.5, 0.056);
    if (beat % 4 === 2) tone(harmony[1], 2.4, 0.065, 0.13, 'sine', 0.28);
    beat++;
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    if (ctx) ctx.suspend().catch(() => {});
  }
  return {
    start(index) {
      site = index;
      beat = 0;
      clearInterval(timer);
      if (enabled) {
        wake();
        phrase();
        timer = setInterval(phrase, 540 + index * 65);
      }
    },
    stop,
    enable(value, activeSite) {
      enabled = value;
      if (value && activeSite != null) this.start(activeSite);
      else stop();
    },
    ping() {
      wake();
      tone(78, 1.7, 0.13);
      tone(78, 1.5, 0.038, 0.29);
    },
    shot(good) {
      tone(38, 0.1, 0.13, 0, 'triangle', 0.004);
      if (good) {
        tone(76, 0.45, 0.08, 0.08);
        tone(83, 0.6, 0.075, 0.19);
      }
    },
  };
}
