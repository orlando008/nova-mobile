// Soft celesta, plucked strings and a bass line in a lilting three-beat meter.
const chords = [
  [
    [62, 66, 69, 73],
    [59, 62, 66, 69],
    [55, 59, 62, 66],
    [57, 61, 64, 67],
  ],
  [
    [59, 62, 66, 69],
    [55, 59, 62, 66],
    [52, 55, 59, 62],
    [54, 58, 61, 64],
  ],
  [
    [64, 68, 71, 75],
    [61, 64, 68, 71],
    [57, 61, 64, 68],
    [59, 63, 66, 69],
  ],
];
export function soundbox() {
  let ctx,
    bus,
    timer,
    beat = 0,
    route = 0,
    live = false;
  function tone(note, len, amp, delay = 0, type = 'sine') {
    if (!live || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + delay,
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(amp, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + len + 0.02);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  function bar() {
    const c = chords[route][Math.floor(beat / 6) % 4],
      k = beat % 6;
    if (!k) tone(c[0] - 12, 1.15, 0.15, 0, 'sine');
    if (k === 2 || k === 4) tone(c[1], 0.68, 0.05, 0, 'triangle');
    if (k !== 3) tone(c[[2, 3, 1, 0, 2, 1][k]] + (k % 2 === 0 ? 12 : 0), 0.54, 0.065);
    beat++;
  }
  function stop() {
    clearInterval(timer);
    live = false;
    if (ctx) ctx.suspend().catch(() => {});
  }
  return {
    stop,
    start(index, on) {
      stop();
      if (!on) return;
      try {
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (!bus) {
          bus = ctx.createGain();
          bus.gain.value = 0.15;
          bus.connect(ctx.destination);
        }
        live = true;
        route = index;
        beat = 0;
        ctx.resume().catch(() => {});
        timer = setInterval(bar, [215, 225, 200][index]);
      } catch {
        live = false;
      }
    },
    notice(type) {
      if (type === 'spark') tone(86, 0.17, 0.09);
      if (type === 'charged') {
        tone(86, 0.26, 0.1);
        tone(93, 0.35, 0.08, 0.1);
      }
      if (type === 'perfect' || type === 'delivery') {
        [74, 78, type === 'perfect' ? 85 : 81].forEach((n, i) => tone(n, 0.5, 0.13, i * 0.09));
      }
      if (type === 'squall' || type === 'miss') tone(47, 0.32, 0.055, 0, 'triangle');
    },
  };
}
