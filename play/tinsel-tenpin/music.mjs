// An original celesta tune over pizzicato bass and soft sleigh bells.
const phrase = [
  76, 0, 79, 81, 79, 76, 74, 0, 71, 74, 76, 0, 72, 76, 79, 84, 83, 79, 78, 74, 71, 0, 74, 0, 76, 0, 79, 81,
  83, 84, 86, 83, 79, 78, 76, 74, 72, 0, 76, 74, 71, 69, 67, 0, 0, 0, 0, 0,
];
const roots = [48, 55, 48, 50, 48, 55, 53, 55];
export function makeMusic() {
  let ctx,
    bus,
    timer,
    noise,
    live = false,
    beat = 0;
  function tone(midi, seconds, vol, type = 'sine', delay = 0) {
    if (!live || ctx?.state !== 'running') return;
    const t = ctx.currentTime + delay,
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  function rustle(freq, len, volume, resonance = 0.5) {
    if (!live || ctx?.state !== 'running') return;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      env = ctx.createGain(),
      t = ctx.currentTime;
    source.buffer = noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = resonance;
    env.gain.setValueAtTime(0.001, t);
    env.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + len);
    source.connect(filter);
    filter.connect(env);
    env.connect(bus);
    source.start(t);
    source.stop(t + len + 0.02);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  }
  function pulse() {
    const i = beat % 48,
      n = phrase[i],
      root = roots[Math.floor(i / 6)];
    if (n) {
      tone(n, 0.44, 0.094);
      tone(n + 12, 0.22, 0.022);
    }
    if (i % 6 === 0) tone(root, 0.8, 0.12, 'triangle');
    if (i % 6 === 3) tone(root + 7, 0.44, 0.065, 'triangle');
    if (i % 3 === 2) rustle(6400, 0.11, 0.04, 1.8);
    beat++;
  }
  function stop() {
    live = false;
    clearInterval(timer);
    if (ctx) ctx.suspend().catch(() => {});
  }
  return {
    stop,
    start(enabled) {
      if (!enabled) {
        stop();
        return;
      }
      if (live) return;
      try {
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (!bus) {
          bus = ctx.createGain();
          bus.gain.value = 0.16;
          bus.connect(ctx.destination);
          noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
          const samples = noise.getChannelData(0);
          let n = 169;
          for (let i = 0; i < samples.length; i++) {
            n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
            samples[i] = n / 2147483648 - 1;
          }
        }
        live = true;
        ctx.resume().catch(() => {});
        timer = setInterval(pulse, 232);
      } catch {
        live = false;
      }
    },
    roll() {
      rustle(145, 1.45, 0.26);
    },
    hit(n) {
      rustle(1500 + n * 100, 0.12, 0.24);
      tone(48 + n, 0.13, 0.15, 'triangle');
    },
    result(mark) {
      if (mark === 'X' || mark === '/')
        [74, 78, 81, mark === 'X' ? 86 : 83].forEach((n, i) => tone(n, 0.52, 0.14, 'sine', i * 0.087));
    },
  };
}
