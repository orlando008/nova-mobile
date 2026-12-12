// Beat Maker's sound engine. The live player and the file export build the same Web Audio graph and schedule the
// same events from code.js, so a download sounds exactly like what plays in the app.

import {
  EXPORT_SAMPLE_RATE, LANES, LANE_IDS, arrangement, audibleLanes, encodeWav, finishMix, reverbImpulse, stepEvents,
  stepSeconds, swingDelay, synthesize, timeline,
} from '../../carts/beat-maker/code.js?v=1';

import { nearestTick } from './live.mjs?v=1';

const LOOKAHEAD = 0.12;
const TICK_MS = 25;
const TAIL_SECONDS = 2.6;

function saturation(amount) {
  const curve = new Float32Array(1024);
  const k = Math.tanh(amount);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / k;
  }
  return curve;
}

// lanes → (dry) bus and (sends) room → tone (lo-fi filter) → grit (lo-fi saturation) → glue compressor → volume
function buildGraph(ctx) {
  const room = ctx.createConvolver();
  const [left, right] = reverbImpulse(ctx.sampleRate);
  const impulse = ctx.createBuffer(2, left.length, ctx.sampleRate);
  impulse.copyToChannel(left, 0);
  impulse.copyToChannel(right, 1);
  room.buffer = impulse;
  const wet = ctx.createGain();
  const bus = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.Q.value = 0.5;
  const grit = ctx.createWaveShaper();
  grit.oversample = '2x';
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -14;
  glue.knee.value = 8;
  glue.ratio.value = 4;
  glue.attack.value = 0.004;
  glue.release.value = 0.18;
  const volume = ctx.createGain();
  room.connect(wet).connect(bus);
  bus.connect(tone).connect(grit).connect(glue).connect(volume).connect(ctx.destination);

  const lanes = {};
  for (const lane of LANES) {
    const input = ctx.createGain();
    const pan = ctx.createStereoPanner();
    const send = ctx.createGain();
    send.gain.value = lane.send;
    input.connect(pan).connect(bus);
    pan.connect(send).connect(room);
    lanes[lane.id] = { input, pan };
  }

  let lofi = -1;
  function apply(beat, smooth) {
    const set = (param, value) => {
      if (smooth) param.setTargetAtTime(value, ctx.currentTime, 0.03);
      else param.value = value;
    };
    const audible = audibleLanes(beat);
    for (const id of LANE_IDS) {
      const mix = beat.mixer[id];
      set(lanes[id].input.gain, audible.has(id) ? mix.vol * 1.25 : 0);
      set(lanes[id].pan.pan, mix.pan);
    }
    set(wet.gain, beat.reverb * 1.1);
    set(tone.frequency, 20000 * Math.pow(2400 / 20000, beat.lofi));
    set(volume.gain, beat.volume);
    if (beat.lofi !== lofi) {
      lofi = beat.lofi;
      grit.curve = lofi > 0 ? saturation(1 + lofi * 3) : null;
    }
  }
  return { lanes, apply, volume };
}

function voice(ctx, cache, kit, lane, pitch) {
  const key = ctx.sampleRate + '|' + kit + '|' + lane + '|' + pitch;
  let buffer = cache.get(key);
  if (!buffer) {
    const data = synthesize(kit, lane, pitch ?? undefined, ctx.sampleRate);
    buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    cache.set(key, buffer);
  }
  return buffer;
}

// Starts one event's sounds. A closed hat chokes a ringing open hat, as on a real kit.
function sound(ctx, graph, cache, kit, event, when, chokes) {
  if (event.lane === 'hat' && chokes.open && chokes.open.when < when) {
    for (const amp of chokes.open.amps) amp.gain.setTargetAtTime(0, when, 0.012);
    chokes.open = null;
  }
  const amps = [];
  for (const pitch of event.pitches ?? [null]) {
    const source = ctx.createBufferSource();
    source.buffer = voice(ctx, cache, kit, event.lane, pitch);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(event.gain, when);
    source.connect(amp).connect(graph.lanes[event.lane].input);
    source.start(when);
    if (event.dur) {
      const end = when + event.dur;
      amp.gain.setValueAtTime(event.gain, end);
      amp.gain.linearRampToValueAtTime(0, end + 0.07);
      source.stop(end + 0.08);
    }
    source.onended = () => amp.disconnect();
    amps.push(amp);
  }
  if (event.lane === 'open') chokes.open = { amps, when };
}

// A short, quiet woodblock pulse. This monitor lives outside the lane mixer and file renderer.
function click(ctx, output, when, downbeat) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.frequency.value = downbeat ? 1480 : 990;
  env.gain.setValueAtTime(0.08, when);
  env.gain.exponentialRampToValueAtTime(0.0001, when + 0.052);
  osc.connect(env).connect(output);
  osc.start(when);
  osc.stop(when + 0.06);
}

export function createEngine({ onStep, onGrid } = {}) {
  let analyser;
  let ctx = null;
  let graph = null;
  let beat = null;
  let run = null;
  let timer = 0;
  let frame = 0;
  let shown = null;
  const cache = new Map();
  const queue = [];

  function ready() {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext({ latencyHint: 'interactive' });
      graph = buildGraph(ctx);
      if (beat) graph.apply(beat, false);
    }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }

  function schedule() {
    const horizon = ctx.currentTime + LOOKAHEAD;
    while (run.time < horizon) {
      const key = run.keys[run.index % run.keys.length];
      const when = Math.max(run.time + swingDelay(beat, run.step), ctx.currentTime);
      const live = onGrid?.(key, run.step);
      if (live?.click && run.step % 4 === 0) click(ctx, graph.volume, when, run.step % 16 === 0);
      const events = stepEvents(beat, key, run.step);
      for (const lane of live?.rolls ?? []) {
        if (!events.some(e => e.lane === lane)) events.push({ lane, gain: 0.8 });
      }
      for (const event of events) {
        if (!run.monitored.has(event.lane)) sound(ctx, graph, cache, beat.kit, event, when, run.chokes);
      }
      run.monitored.clear();
      const lanes = events.map(event => event.lane);
      queue.push({ time: when, key, step: run.step, lanes, notes: {
        bass: beat.patterns[key].notes.bass[run.step], chords: beat.patterns[key].notes.chords[run.step],
      } });
      run.time += stepSeconds(beat.tempo);
      run.step++;
      if (run.step >= beat.length) {
        run.step = 0;
        run.index++;
        run.keys = arrangement(beat, run.mode, run.pattern);
        if (run.index >= run.keys.length) run.index = 0;
      }
    }
  }

  function draw() {
    frame = requestAnimationFrame(draw);
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    while (queue.length > 1 && queue[1].time <= now) queue.shift();
    const current = queue[0]?.time <= now ? queue[0] : null;
    if (current && current !== shown) {
      shown = current;
      onStep?.(current);
    }
  }

  function prepare(kit) {
    // Makes the kit's drum sounds a few at a time, so the first loop doesn't stutter.
    const lanes = LANE_IDS.filter(id => id !== 'bass' && id !== 'chords');
    const next = () => {
      if (!ctx || !lanes.length) return;
      voice(ctx, cache, kit, lanes.shift(), null);
      setTimeout(next, 0);
    };
    next();
  }

  return {
    get playing() {
      return Boolean(run);
    },
    unlock() {
      ready();
      if (beat) prepare(beat.kit);
    },
    setBeat(next) {
      const kitChanged = beat && next.kit !== beat.kit;
      beat = next;
      if (graph) graph.apply(beat, true);
      if (ctx && kitChanged) prepare(beat.kit);
      if (run) {
        run.keys = arrangement(beat, run.mode, run.pattern);
        if (run.step >= beat.length) run.step = 0;
        if (run.index >= run.keys.length) run.index = 0;
      }
    },
    start({ mode, pattern }) {
      ready();
      if (run) this.stop();
      run = { mode, pattern, keys: arrangement(beat, mode, pattern), index: 0, step: 0, time: ctx.currentTime + 0.08,
        chokes: {}, monitored: new Set() };
      schedule();
      timer = setInterval(schedule, TICK_MS);
      frame = requestAnimationFrame(draw);
    },
    follow({ mode, pattern }) {
      if (!run) return;
      Object.assign(run, { mode, pattern, keys: arrangement(beat, mode, pattern) });
      if (run.index >= run.keys.length) run.index = 0;
    },
    stop() {
      clearInterval(timer);
      cancelAnimationFrame(frame);
      run = null;
      queue.length = 0;
      shown = null;
      onStep?.(null);
    },
    // A tap always sounds immediately. Don't retrigger a newly recorded hit if the nearest
    // step is just beyond the scheduling horizon and still waiting to be played.
    tapStep(lane) {
      if (!run) return null;
      const next = { step: run.step, time: run.time + swingDelay(beat, run.step) };
      const target = nearestTick(queue, next, ctx.currentTime - (ctx.outputLatency || 0));
      if (target === next) run.monitored.add(lane);
      return target.step;
    },
    spectrum(bins) {
      if (!ctx) return;
      if (!analyser) {
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.74;
        analyser.maxDecibels = -16;
        graph.volume.connect(analyser);
      }
      analyser.getByteFrequencyData(bins);
    },
    audition(lane, pitches) {
      ready();
      const event = { lane, gain: 0.85, pitches, dur: pitches ? 0.45 : undefined };
      sound(ctx, graph, cache, beat.kit, event, ctx.currentTime + 0.01, {});
    },
  };
}

// Renders the beat offline, faster than real time, to a WAV file's bytes.
export async function renderWav(beat, { mode, pattern, repeats, loopReady }) {
  const { events, duration } = timeline(beat, { mode, pattern, repeats });
  const sampleRate = EXPORT_SAMPLE_RATE;
  const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new OfflineContext(2, Math.ceil((duration + TAIL_SECONDS) * sampleRate), sampleRate);
  const graph = buildGraph(ctx);
  graph.apply(beat, false);
  const cache = new Map();
  const chokes = {};
  for (const event of events) sound(ctx, graph, cache, beat.kit, event, event.time + 0.001, chokes);
  const rendered = await ctx.startRendering();
  const channels = [rendered.getChannelData(0), rendered.getChannelData(1)];
  const mix = finishMix(channels, sampleRate, { loopFrames: Math.round(duration * sampleRate), loopReady });
  return encodeWav(mix, sampleRate);
}
