// Tempo, tonic, four bass roots, two syncopated motifs and lead timbre.
// Sixteenth-note events are queued on the audio clock, independent of frame rate.
const tunes = [
  [124, 50, [0, 7, 9, 5], [16, 19, 21, 19, 14, 16, 12, 9, 12, 14, 16, 21, 19, 16, 14, 12], 'sine'],
  [136, 45, [0, 8, 3, 10], [12, 19, 24, 22, 15, 19, 17, 15, 10, 12, 19, 22, 24, 19, 17, 10], 'triangle'],
  [144, 40, [0, 0, 3, 5], [12, 12, 19, 15, 12, 10, 12, 7, 15, 19, 17, 15, 10, 12, 7, 10], 'sawtooth'],
  [106, 54, [0, 5, 9, 7], [24, 23, 19, 16, 14, 16, 19, 11, 9, 12, 16, 19, 21, 19, 16, 14], 'sine'],
  [128, 43, [0, 10, 8, 5], [19, 22, 24, 27, 26, 22, 19, 17, 15, 17, 19, 24, 22, 19, 14, 12], 'triangle'],
  [152, 41, [0, 1, 8, 7], [12, 19, 13, 12, 20, 25, 24, 19, 15, 22, 20, 19, 13, 12, 7, 11], 'triangle'],
];
export function soundtrack(ctx, world) {
  const [tempo, key, roots, melody, wave] = tunes[world];
  const master = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  filter.frequency.value = world === 2 ? 1100 : 4200;
  filter.connect(master).connect(ctx.destination);
  master.gain.value = 0.32;
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.13), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function voice(when, pitch, duration, volume, type = 'sine') {
    const env = ctx.createGain(),
      o = type === 'hat' ? ctx.createBufferSource() : ctx.createOscillator();
    if (type === 'hat') o.buffer = noise;
    else {
      o.type = type;
      o.frequency.setValueAtTime(pitch === null ? 145 : 440 * 2 ** ((key + pitch - 69) / 12), when);
      if (pitch === null) o.frequency.exponentialRampToValueAtTime(44, when + 0.09);
    }
    env.gain.setValueAtTime(0.00001, when);
    env.gain.linearRampToValueAtTime(volume, when + 0.008);
    env.gain.exponentialRampToValueAtTime(0.00001, when + duration);
    o.connect(env).connect(filter);
    o.start(when);
    o.stop(when + duration + 0.01);
  }
  let next = ctx.currentTime + 0.02,
    step = 0;
  const unit = 15 / tempo;
  function queue() {
    next = Math.max(next, ctx.currentTime + 0.005);
    while (next < ctx.currentTime + 0.14) {
      const n = step % 16,
        bar = Math.floor(step / 16) % 8,
        root = roots[bar % 4];
      if (n % 4 === 0 && (world !== 3 || n % 8 === 0)) voice(next, null, 0.26, 0.19);
      if (n % 4 === 2 || n === 15) voice(next, 0, 0.055, 0.039, 'hat');
      if (n === 4 || n === 12) voice(next, 0, 0.126, 0.078, 'hat');
      if ([0, 3, 6, 8, 11, 14].includes(n))
        voice(next, root - 12 + (n === 6 || n === 14 ? 7 : 0), unit * 3, 0.113, 'triangle');
      if (n === 0 || n === 8) {
        const third = world === 0 || world === 3 ? (root === 9 ? 3 : 4) : root === 0 || root === 5 ? 3 : 4;
        for (const d of [0, third, 7]) voice(next, root + d, unit * 9, 0.027);
      }
      const beat = [
        [0, 3, 6, 10],
        [0, 2, 7, 12],
        [0, 3, 8, 11],
        [0, 5, 9, 14],
        [0, 4, 7, 10],
        [0, 3, 6, 12],
      ][world].indexOf(n);
      if (beat !== -1) {
        const note = melody[(bar % 4) * 4 + beat] + (bar >= 4 && beat === 2 ? 12 : 0);
        const amp = wave === 'sawtooth' ? 0.029 : 0.068;
        voice(next, note, unit * 4, amp, wave);
        voice(next + unit * 3, note, unit * 3, amp * 0.21);
      }
      next += unit;
      step++;
    }
  }
  queue();
  const timer = setInterval(queue, 45);
  return () => {
    clearInterval(timer);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
    setTimeout(() => master.disconnect(), 400);
  };
}
