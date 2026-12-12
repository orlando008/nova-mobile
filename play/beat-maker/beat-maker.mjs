import {
  ACCENT, KITS, LANES, LANE_IDS, NOTE_LANES, NOTE_NAMES, ON, OFF, PATTERN_KEYS, SCALES, SOFT, SONG_MAX, STARTERS,
  SWING_MAX, TEMPO, audibleLanes, beatEmpty, blankBeat, chordPitches, clearLane, clearPattern, copyPattern, decodeShare,
  degreeCount, degreeName, degreePitch, encodeMidi, encodeShare, exportSeconds, fileName, fillLane, kitOf,
  laneActive, laneLabel, laneOf, patternEmpty, randomBeat, readBeat, setMix, setStep, shiftLane, starterBeat,
  toggleStep, update,
} from '../../carts/beat-maker/code.js?v=1';
import { createEngine, renderWav } from './audio.mjs?v=2';
import { padLayout, recorder } from './live.mjs?v=1';

const STORE_KEY = 'nova-mobile.beat-maker';
const studio = document.querySelector('#studio');
const sheet = document.querySelector('#sheet');
const toast = document.querySelector('#toast');
const notice = document.querySelector('#storage');
const advancedSwitch = document.querySelector('[data-action="advanced"]');

const engine = createEngine({ onStep: paintStep, onGrid: liveGrid });
let { store, available } = loadStore();
let beat = store.current;
const ui = {
  page: 0,
  live: location.hash === '#live',
  step: null,
  lastNote: { bass: 0, chords: 0 },
  sheet: null,
  edit: null,
  exportOptions: { bars: 8, mode: 'pattern', repeats: 4, loopReady: false },
  rendered: null,
  rendering: false,
  taps: [],
  confirmDelete: null,
};
let saveTimer = 0;
let toastTimer = 0;
let holdTimer = 0;
let holdRepeat = 0;
let held = false;

// --- Storage ---------------------------------------------------------------------------------------------------

function readStore(raw) {
  const library = Array.isArray(raw?.library) ? raw.library.slice(0, 200).flatMap(item => (
    item && typeof item.id === 'string' ? [{ id: item.id, saved: Number(item.saved) || 0, beat: readBeat(item.beat) }]
      : [])) : [];
  return {
    format: 1,
    current: raw?.current ? readBeat(raw.current) : starterBeat('boombap'),
    currentId: typeof raw?.currentId === 'string' ? raw.currentId : null,
    dirty: raw?.dirty === true,
    library,
    advanced: raw?.advanced === true,
    lane: LANE_IDS.includes(raw?.lane) ? raw.lane : 'kick',
    pattern: PATTERN_KEYS.includes(raw?.pattern) ? raw.pattern : 'A',
    panelClosed: raw?.panelClosed === true,
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return { store: readStore(raw ? JSON.parse(raw) : null), available: true };
  } catch {
    return { store: readStore(null), available: false };
  }
}

function persist(now = false) {
  clearTimeout(saveTimer);
  const write = () => {
    store.current = beat;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
      available = true;
    } catch {
      available = false;
    }
    notice.hidden = available;
  };
  if (now) write();
  else saveTimer = setTimeout(write, 250);
}

// --- Helpers ---------------------------------------------------------------------------------------------------

const escape = text => String(text).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const pattern = () => beat.patterns[store.pattern];
const visibleLanes = () => LANES.filter(lane => store.advanced || lane.simple);
const playMode = () => (store.advanced && !ui.live ? beat.play : 'pattern');
const isNoteLane = id => NOTE_LANES.includes(id);

function buzz() {
  try {
    navigator.vibrate?.(8);
  } catch {
    // Vibration is optional.
  }
}

function say(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
}

function edit(next, { rerender = true } = {}) {
  beat = next;
  store.dirty = true;
  ui.rendered = null;
  engine.setBeat(beat);
  persist();
  if (rerender) render();
}

function libraryEntry(entryBeat, id = null) {
  const entry = { id: id ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 7), saved: Date.now(),
    beat: entryBeat };
  store.library = [entry, ...store.library.filter(item => item.id !== entry.id)];
  return entry;
}

// Swaps in a different beat. A beat with unsaved changes goes to My beats first, so nothing is ever lost.
function replaceBeat(next, { id = null } = {}) {
  if (store.dirty && !beatEmpty(beat)) {
    libraryEntry(beat, store.currentId);
    say('Saved “' + beat.name + '” to My beats');
  }
  takes.reset();
  beat = next;
  store.currentId = id;
  store.dirty = false;
  store.pattern = 'A';
  ui.page = 0;
  ui.rendered = null;
  if (!visibleLanes().some(lane => lane.id === store.lane)) store.lane = 'kick';
  engine.setBeat(beat);
  if (engine.playing) engine.follow({ mode: playMode(), pattern: store.pattern });
  persist(true);
  render();
}

// Chord names come from the scale: a minor third makes 'm', a diminished fifth '°', no third at all 'sus'.
function noteLabel(lane, degree) {
  if (lane !== 'chords') return degreeName(beat, lane, degree);
  const root = degreePitch(beat, 'chords', degree);
  const third = (degreePitch(beat, 'chords', degree + 2) - root) % 12;
  const fifth = (degreePitch(beat, 'chords', degree + 4) - root) % 12;
  const suffix = third === 3 ? (fifth === 6 ? '°' : 'm') : third === 4 ? '' : 'sus';
  return NOTE_NAMES[root % 12] + suffix;
}

function pitchesFor(lane, degree) {
  return lane === 'chords' ? chordPitches(beat, degree) : [degreePitch(beat, lane, degree)];
}

function audition(lane, degree) {
  engine.setBeat(beat);
  engine.audition(lane, isNoteLane(lane) ? pitchesFor(lane, degree ?? ui.lastNote[lane]) : undefined);
}

// --- Rendering -------------------------------------------------------------------------------------------------

// --- Live pads -------------------------------------------------------------------------------------------------

const takes = recorder();
const heldPads = new Map();
const shortcuts = '1234QWERASDFZXCV';
const drumArt = {
  kick: '<circle cx="16" cy="13" r="10"/><circle cx="16" cy="13" r="6"/><path d="M9 20l-3 4m17-4 3 4"/>',
  snare: '<path d="M4 11h24v10H4zM4 14h24M7 14l3 7 4-7 4 7 4-7 3 7M8 3l8 5 10-6"/>',
  clap: '<path d="M5 16l6-6 5 6 6-6 5 6M8 21l4-4 4 4 5-4 4 4M16 2v6M6 4l4 3m16-3-4 3"/>',
  hat: '<path d="M3 12Q16 5 29 12ZM3 16h26M16 4v5m0 7v8m-5 0h10"/>',
  open: '<path d="M3 12Q14 2 28 6ZM3 17h26M16 2v4m0 11v7m-5 0h10"/>',
  tom: '<ellipse cx="16" cy="8" rx="10" ry="4"/><path d="M6 8v10c0 6 20 6 20 0V8M10 12v8m12-8v8"/>',
  crash: '<path d="M3 14q13-6 26-2L16 7ZM16 4v4m0 7v8M7 4l2 2m16-3-2 2"/>',
  perc: '<path d="M5 10v6m5-10v14m6-17v20m6-16v12m5-9v6"/>',
};
let livePads = [];
let roll = false;
let metronome = false;
let meterFrame = 0;
const bins = new Uint8Array(512);

function livePanel() {
  livePads = padLayout(beat);
  const audible = audibleLanes(beat);
  return `<section class="live-deck" aria-label="Live pads">
    <div class="scope">
      <div><b>${escape(beat.name)}</b><small>${NOTE_NAMES[beat.key]} ${SCALES[beat.scale].name} · Loop ${store.pattern}</small></div>
      <canvas width="880" height="108" aria-label="Live audio spectrum"></canvas>
      <div class="loop-strip" aria-hidden="true">${Array.from({length:beat.length}, (_, i) => `<i data-tick="${i}"></i>`).join('')}</div>
    </div>
    <div class="live-tools">
      <button data-action="record" aria-pressed="${takes.recording}"><i></i><span>${takes.recording ? 'Done' : 'Record'}</span></button>
      <button data-action="undo" aria-label="Undo last take" ${takes.canUndo ? '' : 'disabled'}>Undo</button>
      <button data-action="roll" aria-pressed="${roll}">Roll</button>
      <button data-action="click" aria-label="Metronome" aria-pressed="${metronome}">Click</button>
    </div>
    <div class="live-grid">${livePads.map(({ lane, degree }, i) => {
      const note = degree !== undefined;
      const name = lane === 'chords' ? 'Chord' : laneLabel(beat, lane);
      const label = note ? noteLabel(lane, degree) : '';
      return `<button class="strike" data-strike="${i}" style="--tint:${laneOf(lane).color}"
        aria-label="${name} ${label}" aria-keyshortcuts="${shortcuts[i]}" ${audible.has(lane) ? '' : 'disabled'}>
        <small>${shortcuts[i]}</small>
        ${note ? `<strong>${label}</strong>` : `<svg viewBox="0 0 32 26" aria-hidden="true">${drumArt[lane]}</svg>`}
        <span>${audible.has(lane) ? name : 'Muted'}</span>
      </button>`;
    }).join('')}</div>
    <p class="live-hint"></p>
  </section>`;
}

function drawMeter() {
  const canvas = studio.querySelector('.scope canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  const gradient = c.createLinearGradient(0, 0, canvas.width, 0);
  ['#ff647f', '#ffba5a', '#75efcc', '#43dbff', '#af93ff', '#ff75cc'].forEach((color, i) =>
    gradient.addColorStop(i / 5, color));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = () => {
    engine.spectrum(bins);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = gradient;
    let peak = 0;
    for (let i = 0; i < 80; i++) {
      const bin = Math.round(Math.pow(360, i / 80));
      const level = bins[bin];
      peak = Math.max(peak, level);
      const h = 6 + 96 * (level / 255) ** 2;
      c.fillRect(i * 11 + 1, (108 - h) / 2, 8, h);
    }
    meterFrame = !reduced && (engine.playing || peak > 1) ? requestAnimationFrame(frame) : 0;
  };
  frame();
}

function refreshLive() {
  if (!ui.live) return;
  const button = studio.querySelector('[data-action="record"]');
  button.setAttribute('aria-pressed', String(takes.recording));
  button.querySelector('span').textContent = takes.recording ? 'Done' : 'Record';
  studio.querySelector('[data-action="undo"]').disabled = !takes.canUndo;
  studio.querySelector('.live-hint').textContent = takes.recording
    ? 'Recording to ' + store.pattern + ' · Hits snap to the beat. Tap Done to keep this take.'
    : roll ? 'Hold drum pads for a roll. Turn on Record to keep it.'
      : 'Play with both thumbs. Record adds your taps to the loop.';
  const current = pattern();
  for (const tick of studio.querySelectorAll('[data-tick]')) {
    const hits = LANES.filter(l => current.steps[l.id][tick.dataset.tick]);
    tick.style.setProperty('--hit', hits[0]?.color ?? '');
    tick.style.setProperty('--size', Math.min(100, 30 + hits.length * 16) + '%');
  }
}

function glow(index) {
  const pad = studio.querySelector(`[data-strike="${index}"]`);
  if (!pad || pad.disabled) return;
  pad.classList.remove('lit');
  void pad.offsetWidth;
  pad.classList.add('lit');
}

function capture(step, pad) {
  const next = takes.hit(beat, store.pattern, step, pad);
  if (next !== beat) {
    edit(next, { rerender: false });
    refreshLive();
  }
}

function strike(index, id) {
  const pad = livePads[index];
  if (!audibleLanes(beat).has(pad.lane)) return;
  if (id !== undefined) heldPads.set(id, index);
  // Timestamp the gesture before synthesizing an uncached voice.
  const timed = takes.recording || (roll && !isNoteLane(pad.lane));
  const step = timed ? engine.tapStep(pad.lane) : null;
  engine.audition(pad.lane, isNoteLane(pad.lane) ? pitchesFor(pad.lane, pad.degree) : undefined);
  glow(index);
  if (step !== null) capture(step, pad);
  if (!meterFrame) meterFrame = requestAnimationFrame(drawMeter);
}

// Rolls use the audio clock so a dropped animation frame won't change the groove.
function liveGrid(key, step) {
  if (!ui.live || key !== store.pattern || sheet.open) return;
  const rolls = new Set();
  if (roll) {
    for (const index of heldPads.values()) {
      const pad = livePads[index];
      if (isNoteLane(pad.lane)) continue;
      rolls.add(pad.lane);
      capture(step, pad);
    }
  }
  return { click: metronome, rolls };
}

function endTake() {
  heldPads.clear();
  takes.arm(false);
  refreshLive();
}

studio.addEventListener('pointerdown', event => {
  const pad = event.target.closest('[data-strike]');
  if (!pad || pad.disabled || event.button !== 0) return;
  event.preventDefault();
  pad.setPointerCapture(event.pointerId);
  strike(Number(pad.dataset.strike), event.pointerId);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  studio.addEventListener(type, event => heldPads.delete(event.pointerId));
}
studio.addEventListener('click', event => {
  const pad = event.target.closest('[data-strike]');
  if (pad && !event.detail) strike(Number(pad.dataset.strike));
});
window.addEventListener('blur', () => heldPads.clear());
document.addEventListener('keydown', event => {
  if (!ui.live || sheet.open || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  if (event.key.length !== 1) return;
  const i = shortcuts.indexOf(event.key.toUpperCase());
  if (i >= 0) strike(i, event.code);
});
document.addEventListener('keyup', event => heldPads.delete(event.code));

const ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>',
};
const COUNTS = ['', 'e', '&', 'a'];

function render() {
  cancelAnimationFrame(meterFrame);
  meterFrame = 0;
  heldPads.clear();
  const adv = store.advanced;
  advancedSwitch.setAttribute('aria-checked', String(adv));
  document.body.classList.toggle('advanced', adv);
  if (!visibleLanes().some(lane => lane.id === store.lane)) store.lane = 'kick';
  if (beat.length === 16) ui.page = 0;
  const kit = kitOf(beat.kit);
  const lane = laneOf(store.lane);
  studio.innerHTML = `
    <section class="transport">
      <button class="play${engine.playing ? ' on' : ''}" data-action="play"
        aria-label="${engine.playing ? 'Stop' : 'Play'}">${engine.playing ? ICONS.stop : ICONS.play}</button>
      <div class="tempo" role="group" aria-label="Tempo">
        <button class="nudge" data-action="tempo" data-delta="-1" aria-label="Slower">−</button>
        <button class="readout" data-action="tempo-sheet" aria-label="Tempo ${beat.tempo} beats per minute">
          <strong>${beat.tempo}</strong><small>BPM</small></button>
        <button class="nudge" data-action="tempo" data-delta="1" aria-label="Faster">+</button>
      </div>
      <button class="kit" data-action="kits" style="--tint:${kit.color}" aria-label="Sound: ${kit.name}">
        <small>Sound</small><strong>${kit.name}</strong></button>
    </section>
    <nav class="studio-mode" aria-label="Instrument view">
      <button data-action="steps" aria-pressed="${!ui.live}"><i></i>Steps</button>
      <button data-action="live" aria-pressed="${ui.live}"><i></i>Live Pads</button>
    </nav>
    ${ui.live ? livePanel() : `
    ${adv ? advancedPanel() : ''}
    ${adv ? patternBar() : ''}
    <section class="tracks${adv ? '' : ' compact'}" aria-label="Instruments">${visibleLanes().map(trackRow).join('')}</section>
    ${adv ? '' : hiddenLanesNote()}
    <section class="editor" style="--lane:${lane.color}">
      <div class="editor-head">
        <h2><span class="swatch"></span>${escape(laneLabel(beat, lane.id))}</h2>
        ${beat.length === 32 ? `<div class="seg pages" role="group" aria-label="Steps shown">
          <button data-action="page" data-page="0" aria-pressed="${ui.page === 0}">1–16</button>
          <button data-action="page" data-page="1" aria-pressed="${ui.page === 1}">17–32</button></div>` : ''}
        ${adv ? `<button class="small" data-action="lane-sheet" aria-label="${escape(laneLabel(beat, lane.id))} settings">
          Settings</button>` : ''}
      </div>
      <div class="pads">${pads()}</div>
      <p class="hint">${hint()}</p>
    </section>`}
    <nav class="dock">
      <button data-action="beats">Beats</button>
      <button data-action="surprise" aria-label="Surprise me with a new beat">🎲 Surprise</button>
      <button class="primary" data-action="download">Download</button>
    </nav>`;
  if (ui.live) { refreshLive(); drawMeter(); }
  paintStep(ui.step, false);
}

function hint() {
  if (!store.advanced) {
    return isNoteLane(store.lane) ? 'Tap a square to play a bass note there. Each row is one beat.'
      : 'Tap the squares where the sound should play. Each row is one beat.';
  }
  return isNoteLane(store.lane) ? 'Tap to add the last note you picked. Hold a square to choose its note and loudness.'
    : 'Tap to add or remove a hit. Hold a square to make it soft or accented.';
}

function hiddenLanesNote() {
  const hidden = LANES.filter(lane => !lane.simple && laneActive(beat, store.pattern, lane.id));
  if (!hidden.length) return '';
  return `<p class="also">Also playing: ${hidden.map(lane => escape(laneLabel(beat, lane.id))).join(', ')}.
    Turn on Advanced to edit ${hidden.length > 1 ? 'them' : 'it'}.</p>`;
}

function trackRow(lane) {
  const steps = pattern().steps[lane.id].slice(0, beat.length);
  const selected = lane.id === store.lane;
  const mix = beat.mixer[lane.id];
  const name = escape(laneLabel(beat, lane.id));
  return `<div class="track${selected ? ' selected' : ''}${mix.mute ? ' muted' : ''}" data-lane="${lane.id}"
      style="--lane:${lane.color}">
    <button class="pick" data-action="lane" data-lane="${lane.id}" aria-pressed="${selected}">
      <span class="dot" aria-hidden="true"></span><span class="name">${name}</span>
      <span class="mini${beat.length === 32 ? ' long' : ''}" aria-hidden="true">${steps.map((v, i) =>
        `<i class="v${v}${i % 4 === 0 ? ' beat' : ''}" data-step="${i}"></i>`).join('')}</span>
    </button>
    ${store.advanced ? `
      <button class="ms${mix.mute ? ' on' : ''}" data-action="mute" data-lane="${lane.id}" aria-pressed="${mix.mute}"
        aria-label="Mute ${name}">M</button>
      <button class="ms solo${mix.solo ? ' on' : ''}" data-action="solo" data-lane="${lane.id}"
        aria-pressed="${mix.solo}" aria-label="Solo ${name}">S</button>` : ''}
  </div>`;
}

function pads() {
  const lane = store.lane;
  const steps = pattern().steps[lane];
  const notes = pattern().notes[lane];
  let html = '';
  for (let i = 0; i < 16; i++) {
    const step = ui.page * 16 + i;
    const v = steps[step];
    const count = i % 4 === 0 ? String(ui.page * 4 + i / 4 + 1) : COUNTS[i % 4];
    const note = v && notes ? noteLabel(lane, notes[step]) : '';
    const loud = ['off', 'soft', 'on', 'accented'][v];
    html += `<button class="pad v${v}${i % 4 === 0 ? ' downbeat' : ''}" data-action="pad" data-step="${step}"
      aria-pressed="${v > 0}" aria-label="Step ${step + 1}, ${loud}${note ? ', ' + note : ''}">
      <span class="count">${count}</span>${note ? `<span class="note">${note}</span>` : ''}</button>`;
  }
  return html;
}

function advancedPanel() {
  const keys = NOTE_NAMES.map((name, i) => `<option value="${i}"${i === beat.key ? ' selected' : ''}>${name}</option>`);
  const scales = Object.entries(SCALES).map(([id, scale]) =>
    `<option value="${id}"${id === beat.scale ? ' selected' : ''}>${scale.name}</option>`);
  const slider = (field, label, value, max, unit = '%') => `<label class="slider"><span>${label}
      <output data-out="${field}">${Math.round(value * 100)}${unit}</output></span>
    <input type="range" min="0" max="${max}" step="1" value="${Math.round(value * 100)}" data-field="${field}"></label>`;
  return `<details class="panel" ${store.panelClosed ? '' : 'open'} data-panel>
    <summary>Groove and sound</summary>
    <div class="controls">
      ${slider('swing', 'Swing', beat.swing, SWING_MAX * 100)}
      <label class="pick-field"><span>Key</span><select data-field="key">${keys.join('')}</select></label>
      <label class="pick-field"><span>Scale</span><select data-field="scale">${scales.join('')}</select></label>
      <div class="pick-field"><span>Steps</span><div class="seg" role="group" aria-label="Steps per pattern">
        <button data-action="length" data-length="16" aria-pressed="${beat.length === 16}">16</button>
        <button data-action="length" data-length="32" aria-pressed="${beat.length === 32}">32</button></div></div>
      ${slider('reverb', 'Room', beat.reverb, 100)}
      ${slider('lofi', 'Lo-fi', beat.lofi, 100)}
      ${slider('volume', 'Volume', beat.volume, 100)}
    </div>
  </details>`;
}

function patternBar() {
  const live = ui.step?.key;
  return `<section class="patterns">
    <div class="seg letters" role="group" aria-label="Pattern">${PATTERN_KEYS.map(key => `
      <button data-action="pattern" data-key="${key}" aria-pressed="${key === store.pattern}"
        class="${patternEmpty(beat, key) ? '' : 'filled'}${live === key ? ' live' : ''}">${key}</button>`).join('')}</div>
    <button class="small" data-action="pattern-sheet">Copy or clear</button>
  </section>
  <section class="song">
    <div class="seg" role="group" aria-label="Play button plays">
      <button data-action="playmode" data-mode="pattern" aria-pressed="${beat.play === 'pattern'}">Loop pattern</button>
      <button data-action="playmode" data-mode="song" aria-pressed="${beat.play === 'song'}">Play song</button>
    </div>
    <div class="chain" aria-label="Song order">${beat.song.map((key, i) => `
      <button class="chip" data-action="song-remove" data-index="${i}" aria-label="Remove pattern ${key} from place ${i + 1}">
        ${key}<span aria-hidden="true">×</span></button>`).join('')}
      ${beat.song.length < SONG_MAX ? `<button class="chip add" data-action="song-add"
        aria-label="Add pattern ${store.pattern} to the song">+ ${store.pattern}</button>` : ''}
    </div>
  </section>`;
}

let lastPainted = [];
function paintStep(info, flash = true) {
  ui.step = info;
  for (const element of lastPainted) element.classList.remove('now');
  lastPainted = [];
  const playButton = studio.querySelector('.play');
  if (!info) return;
  if (store.advanced) {
    for (const button of studio.querySelectorAll('.letters button')) {
      button.classList.toggle('live', button.dataset.key === info.key);
    }
  }
  if (info.key !== store.pattern) return;
  if (ui.live) {
    lastPainted = [...studio.querySelectorAll(`[data-tick="${info.step}"]`)];
    lastPainted.forEach(tick => tick.classList.add('now'));
    if (flash) livePads.forEach(({ lane, degree }, i) => {
      if (info.lanes.includes(lane) && (degree === undefined || info.notes[lane] === degree)) glow(i);
    });
    return;
  }
  const selector = `[data-step="${info.step}"]`;
  lastPainted = [...studio.querySelectorAll('.mini i' + selector + ', .pad' + selector)];
  for (const element of lastPainted) element.classList.add('now');
  if (!flash) return;
  for (const lane of info.lanes) {
    const dot = studio.querySelector(`.track[data-lane="${lane}"] .dot`);
    if (!dot) continue;
    dot.classList.remove('hit');
    void dot.offsetWidth;
    dot.classList.add('hit');
  }
  if (info.step % 4 === 0) {
    playButton?.classList.remove('pulse');
    void playButton?.offsetWidth;
    playButton?.classList.add('pulse');
  }
}

// --- Sheets ----------------------------------------------------------------------------------------------------

function openSheet(name, data) {
  if (ui.live) endTake();
  ui.sheet = name;
  ui.edit = data ?? null;
  ui.confirmDelete = null;
  ui.openedAt = performance.now();
  renderSheet();
  if (!sheet.open) sheet.showModal();
}

function closeSheet() {
  ui.sheet = null;
  ui.edit = null;
  if (sheet.open) sheet.close();
}

function renderSheet() {
  const views = { kits: kitsSheet, tempo: tempoSheet, beats: beatsSheet, download: downloadSheet, lane: laneSheet,
    step: stepSheet, pattern: patternSheet, shared: sharedSheet };
  const view = views[ui.sheet];
  if (!view) return;
  const [title, body] = view();
  sheet.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">${title}</h2>
    <button class="close" data-action="close-sheet" aria-label="Close">×</button></div><div class="sheet-body">${body}</div>`;
}

function kitsSheet() {
  return ['Pick a sound', `<div class="kits">${KITS.map(kit => `
    <button class="kit-card" data-action="kit" data-kit="${kit.id}" aria-pressed="${kit.id === beat.kit}"
      style="--tint:${kit.color}"><strong>${kit.name}</strong><small>${kit.blurb}</small></button>`).join('')}</div>
    <p class="fine">Changing the sound keeps your beat. Every sound is made by the app, so your tracks are yours to
      use anywhere.</p>`];
}

function tempoSheet() {
  return ['Tempo', `<label class="slider big"><span>Beats per minute <output data-out="tempo">${beat.tempo}</output></span>
      <input type="range" min="${TEMPO.min}" max="${TEMPO.max}" step="1" value="${beat.tempo}" data-field="tempo"></label>
    <button class="tap" data-action="tap-tempo">Tap here in time</button>
    <p class="fine">Tap four or more times to set the tempo from your own rhythm.</p>
    <div class="presets">${[70, 90, 100, 124, 140].map(bpm =>
      `<button data-action="set-tempo" data-tempo="${bpm}">${bpm}</button>`).join('')}</div>`];
}

function beatsSheet() {
  const saved = store.library.map(entry => `
    <li><button class="open-beat" data-action="open-beat" data-id="${entry.id}">
        <strong>${escape(entry.beat.name)}</strong>
        <small>${escape(kitOf(entry.beat.kit).name)} · ${entry.beat.tempo} BPM · ${new Date(entry.saved)
          .toLocaleDateString()}</small></button>
      <button class="small danger" data-action="delete-beat" data-id="${entry.id}">
        ${ui.confirmDelete === entry.id ? 'Delete?' : 'Delete'}</button></li>`).join('');
  return ['Beats', `
    <h3>This beat</h3>
    <div class="save-row"><label class="sr-only" for="beat-name">Beat name</label>
      <input id="beat-name" maxlength="32" value="${escape(beat.name)}" data-field="name" autocomplete="off">
      <button class="primary" data-action="save-beat">${store.currentId ? 'Save' : 'Save to My beats'}</button></div>
    <div class="row-actions"><button data-action="share-link">Copy link</button>
      <button data-action="blank">New empty beat</button></div>
    <h3>Start from a beat</h3>
    <div class="starters">${STARTERS.map(starter => `
      <button data-action="starter" data-id="${starter.id}" style="--tint:${kitOf(starter.kit).color}">
        <strong>${starter.name}</strong><small>${starter.tempo} BPM</small></button>`).join('')}</div>
    <h3>My beats</h3>
    ${saved ? `<ul class="library">${saved}</ul>` : '<p class="fine">Beats you save appear here.</p>'}`];
}

function exportPlan() {
  const options = ui.exportOptions;
  if (!store.advanced) {
    return { mode: 'pattern', pattern: store.pattern, repeats: Math.max(1, (options.bars * 16) / beat.length),
      loopReady: false };
  }
  return { mode: options.mode, pattern: store.pattern, repeats: options.repeats, loopReady: options.loopReady };
}

function seconds(value) {
  return value < 60 ? Math.round(value) + ' s' : Math.floor(value / 60) + ' min ' + Math.round(value % 60) + ' s';
}

function downloadSheet() {
  const options = ui.exportOptions;
  const plan = exportPlan();
  const choices = store.advanced ? `
    <h3>What to record</h3>
    <div class="seg wide" role="group">
      <button data-action="export-mode" data-mode="pattern" aria-pressed="${options.mode === 'pattern'}">
        Pattern ${store.pattern}</button>
      <button data-action="export-mode" data-mode="song" aria-pressed="${options.mode === 'song'}">
        Song (${beat.song.join(' ')})</button></div>
    <h3>Times through</h3>
    <div class="seg wide" role="group">${[1, 2, 4, 8].map(n => `
      <button data-action="export-repeats" data-repeats="${n}" aria-pressed="${options.repeats === n}">${n}×</button>`)
      .join('')}</div>
    <label class="check"><input type="checkbox" data-field="loop-ready"${options.loopReady ? ' checked' : ''}>
      <span><strong>Loop-ready</strong><small>Exactly the loop’s length, with the echo wrapped to the start, so it
      repeats without a gap in other music apps.</small></span></label>` : `
    <h3>How long?</h3>
    <div class="seg wide" role="group">${[4, 8, 16].map(bars => {
      const length = exportSeconds(beat, { mode: 'pattern', pattern: store.pattern, repeats: (bars * 16) / beat.length });
      return `<button data-action="export-bars" data-bars="${bars}" aria-pressed="${options.bars === bars}">
        ${bars} bars<small>${seconds(length)}</small></button>`;
    }).join('')}</div>`;
  const total = exportSeconds(beat, plan);
  const ready = ui.rendered;
  const canShare = ready && navigator.canShare?.({ files: [ready.file] });
  return ['Download', `
    <p class="fine">Your track is saved as a WAV file. It plays on any phone or computer and keeps full quality.</p>
    ${choices}
    <div class="export">
      ${ready ? `<p class="done">✓ ${escape(ready.file.name)} is ready (${seconds(total)}, ${
        (ready.file.size / 1048576).toFixed(1)} MB)</p>
        <button class="primary" data-action="save-file">Save WAV file</button>
        ${canShare ? '<button data-action="share-file">Share…</button>' : ''}`
      : `<button class="primary" data-action="make-file"${ui.rendering ? ' disabled' : ''}>
        ${ui.rendering ? 'Recording your track…' : 'Make my track (' + seconds(total) + ')'}</button>`}
      ${store.advanced ? '<button data-action="save-midi">Save MIDI file</button>' : ''}
    </div>`];
}

function laneSheet() {
  const id = store.lane;
  const mix = beat.mixer[id];
  const name = escape(laneLabel(beat, id));
  return [name, `
    <label class="slider"><span>Volume <output data-out="mix-vol">${Math.round(mix.vol * 100)}%</output></span>
      <input type="range" min="0" max="100" value="${Math.round(mix.vol * 100)}" data-field="mix-vol"></label>
    <label class="slider"><span>Left or right <output data-out="mix-pan">${panLabel(mix.pan)}</output></span>
      <input type="range" min="-100" max="100" value="${Math.round(mix.pan * 100)}" data-field="mix-pan"></label>
    <div class="row-actions">
      <button data-action="mute" data-lane="${id}" aria-pressed="${mix.mute}">${mix.mute ? 'Unmute' : 'Mute'}</button>
      <button data-action="solo" data-lane="${id}" aria-pressed="${mix.solo}">${mix.solo ? 'Unsolo' : 'Solo'}</button>
      <button data-action="preview">Hear it</button>
    </div>
    <h3>Quick fill</h3>
    <div class="row-actions">
      <button data-action="fill" data-every="4" data-offset="0">Every beat</button>
      <button data-action="fill" data-every="4" data-offset="2">Off-beats</button>
      <button data-action="fill" data-every="2" data-offset="0">Eighths</button>
      <button data-action="fill" data-every="1" data-offset="0">Sixteenths</button>
    </div>
    <h3>Move</h3>
    <div class="row-actions">
      <button data-action="shift" data-dir="-1">◀ One step earlier</button>
      <button data-action="shift" data-dir="1">One step later ▶</button>
    </div>
    <button class="danger wide" data-action="clear-lane">Clear ${name} in pattern ${store.pattern}</button>`];
}

function panLabel(pan) {
  if (Math.abs(pan) < 0.05) return 'Center';
  return Math.round(Math.abs(pan) * 100) + '% ' + (pan < 0 ? 'left' : 'right');
}

function stepSheet() {
  const { step } = ui.edit;
  const lane = store.lane;
  const v = pattern().steps[lane][step];
  const loudness = [['Off', OFF], ['Soft', SOFT], ['Normal', ON], ['Accent', ACCENT]].map(([label, value]) => `
    <button data-action="velocity" data-velocity="${value}" aria-pressed="${v === value}">${label}</button>`).join('');
  let notes = '';
  if (isNoteLane(lane)) {
    const current = pattern().notes[lane][step];
    // One row per octave, low to high, so the same letter in two rows is clearly a different pitch.
    const columns = SCALES[beat.scale].steps.length;
    const rows = [];
    for (let start = 0; start < degreeCount(beat); start += columns) {
      const buttons = [];
      for (let degree = start; degree < Math.min(start + columns, degreeCount(beat)); degree++) {
        buttons.push(`<button data-action="note" data-degree="${degree}" aria-pressed="${v > 0 && current === degree}"
          class="${degree % columns === 0 ? 'root' : ''}">${noteLabel(lane, degree)}</button>`);
      }
      const label = ['Low', 'Higher', 'Top'][rows.length] ?? 'Top';
      rows.push(`<p class="octave">${label}</p><div class="notes" style="--columns:${columns}">${buttons.join('')}</div>`);
    }
    notes = `<h3>${lane === 'chords' ? 'Chord' : 'Note'}</h3>${rows.join('')}`;
  }
  return [`Step ${step + 1} · ${escape(laneLabel(beat, lane))}`, `<h3>Loudness</h3>
    <div class="seg wide" role="group">${loudness}</div>${notes}`];
}

function patternSheet() {
  const others = PATTERN_KEYS.filter(key => key !== store.pattern);
  return [`Pattern ${store.pattern}`, `<h3>Copy to</h3>
    <div class="row-actions">${others.map(key => `
      <button data-action="copy-pattern" data-key="${key}">Pattern ${key}${patternEmpty(beat, key) ? '' : ' (replace)'}</button>`)
      .join('')}</div>
    <button class="danger wide" data-action="clear-pattern">Clear pattern ${store.pattern}</button>`];
}

function sharedSheet() {
  const shared = ui.edit.beat;
  return ['Open a shared beat?', `<p class="fine">Someone sent you “${escape(shared.name)}”
      (${escape(kitOf(shared.kit).name)}, ${shared.tempo} BPM).${store.dirty && !beatEmpty(beat)
      ? ' Your current beat will be saved to My beats first.' : ''}</p>
    <div class="row-actions"><button class="primary" data-action="open-shared">Open it</button>
      <button data-action="close-sheet">Not now</button></div>`];
}

// --- Downloads -------------------------------------------------------------------------------------------------

async function makeFile() {
  if (ui.rendering) return;
  ui.rendering = true;
  renderSheet();
  try {
    const bytes = await renderWav(beat, exportPlan());
    ui.rendered = { file: new File([bytes], fileName(beat, 'wav'), { type: 'audio/wav' }) };
    buzz();
  } catch (error) {
    say('Couldn’t record the track: ' + error.message);
  } finally {
    ui.rendering = false;
    if (ui.sheet === 'download') renderSheet();
  }
}

function saveFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function shareFile(file) {
  try {
    await navigator.share({ files: [file], title: beat.name });
  } catch (error) {
    if (error.name !== 'AbortError') saveFile(file);
  }
}

async function shareLink() {
  const url = location.href.split('#')[0] + '#beat=' + encodeShare(beat);
  try {
    await navigator.clipboard.writeText(url);
    say('Link copied. Anyone who opens it gets this beat.');
  } catch {
    if (navigator.share) navigator.share({ title: beat.name, url }).catch(() => {});
    else window.prompt('Copy this link', url);
  }
}

// --- Input -----------------------------------------------------------------------------------------------------

function tapPad(step) {
  const lane = store.lane;
  const wasOn = pattern().steps[lane][step] > OFF;
  edit(toggleStep(beat, store.pattern, lane, step, ui.lastNote[lane] ?? 0));
  buzz();
  if (!wasOn && !engine.playing) audition(lane, pattern().notes[lane]?.[step]);
}

function changeTempo(delta) {
  edit(update(beat, { tempo: beat.tempo + delta }), { rerender: false });
  const readout = studio.querySelector('.readout strong');
  if (readout) readout.textContent = beat.tempo;
}

function tapTempo() {
  const now = performance.now();
  if (ui.taps.length && now - ui.taps[ui.taps.length - 1] > 2000) ui.taps = [];
  ui.taps.push(now);
  ui.taps = ui.taps.slice(-5);
  buzz();
  if (ui.taps.length < 2) return;
  const gaps = ui.taps.slice(1).map((t, i) => t - ui.taps[i]);
  const average = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  edit(update(beat, { tempo: 60000 / average }), { rerender: false });
  render();
  renderSheet();
}

function showLive(enabled) {
  if (ui.live === enabled) return;
  endTake();
  takes.reset();
  ui.live = enabled;
  if (engine.playing) engine.follow({ mode: playMode(), pattern: store.pattern });
  render();
}

const actions = {
  live: () => showLive(true),
  steps: () => showLive(false),
  record() {
    takes.arm(!takes.recording);
    if (!engine.playing) actions.play();
    else refreshLive();
  },
  undo() {
    edit(takes.undo(beat));
  },
  roll() {
    roll = !roll;
    if (roll && !engine.playing) actions.play();
    else render();
  },
  click() {
    metronome = !metronome;
    if (metronome && !engine.playing) actions.play();
    else render();
  },
  play() {
    engine.unlock();
    if (engine.playing) { endTake(); engine.stop(); }
    else {
      engine.setBeat(beat);
      engine.start({ mode: playMode(), pattern: store.pattern });
    }
    render();
  },
  advanced() {
    if (ui.live) showLive(false);
    store.advanced = !store.advanced;
    if (engine.playing) engine.follow({ mode: playMode(), pattern: store.pattern });
    persist(true);
    render();
  },
  tempo(target) {
    if (held) {
      held = false;
      return;
    }
    changeTempo(Number(target.dataset.delta));
  },
  'tempo-sheet': () => openSheet('tempo'),
  'set-tempo': target => {
    edit(update(beat, { tempo: Number(target.dataset.tempo) }));
    renderSheet();
  },
  'tap-tempo': () => tapTempo(),
  kits: () => openSheet('kits'),
  kit(target) {
    edit(update(beat, { kit: target.dataset.kit }));
    audition('kick');
    setTimeout(() => audition('snare'), 260);
    closeSheet();
  },
  lane(target) {
    store.lane = target.dataset.lane;
    persist();
    render();
    audition(store.lane);
  },
  mute(target) {
    const id = target.dataset.lane;
    edit(setMix(beat, id, { mute: !beat.mixer[id].mute }));
    if (ui.sheet) renderSheet();
  },
  solo(target) {
    const id = target.dataset.lane;
    edit(setMix(beat, id, { solo: !beat.mixer[id].solo }));
    if (ui.sheet) renderSheet();
  },
  pad(target) {
    if (held) {
      held = false;
      return;
    }
    tapPad(Number(target.dataset.step));
  },
  page(target) {
    ui.page = Number(target.dataset.page);
    render();
  },
  pattern(target) {
    store.pattern = target.dataset.key;
    if (engine.playing) engine.follow({ mode: playMode(), pattern: store.pattern });
    persist();
    render();
  },
  playmode(target) {
    edit(update(beat, { play: target.dataset.mode }));
    if (engine.playing) engine.follow({ mode: playMode(), pattern: store.pattern });
  },
  'song-add': () => edit(update(beat, { song: [...beat.song, store.pattern] })),
  'song-remove': target => {
    if (beat.song.length === 1) return say('A song needs at least one pattern');
    const song = beat.song.filter((_, i) => i !== Number(target.dataset.index));
    edit(update(beat, { song }));
  },
  length(target) {
    edit(update(beat, { length: Number(target.dataset.length) }));
  },
  'pattern-sheet': () => openSheet('pattern'),
  'copy-pattern': target => {
    edit(copyPattern(beat, store.pattern, target.dataset.key));
    say('Copied pattern ' + store.pattern + ' to ' + target.dataset.key);
    closeSheet();
  },
  'clear-pattern': () => {
    edit(clearPattern(beat, store.pattern));
    closeSheet();
  },
  'lane-sheet': () => openSheet('lane'),
  preview: () => audition(store.lane),
  fill(target) {
    edit(fillLane(beat, store.pattern, store.lane, Number(target.dataset.every), Number(target.dataset.offset),
      ui.lastNote[store.lane] ?? 0));
  },
  shift: target => edit(shiftLane(beat, store.pattern, store.lane, Number(target.dataset.dir))),
  'clear-lane': () => {
    edit(clearLane(beat, store.pattern, store.lane));
    closeSheet();
  },
  velocity(target) {
    const { step } = ui.edit;
    edit(setStep(beat, store.pattern, store.lane, step, Number(target.dataset.velocity)));
    renderSheet();
  },
  note(target) {
    const { step } = ui.edit;
    const degree = Number(target.dataset.degree);
    const velocity = pattern().steps[store.lane][step] || ON;
    ui.lastNote[store.lane] = degree;
    edit(setStep(beat, store.pattern, store.lane, step, velocity, degree));
    audition(store.lane, degree);
    renderSheet();
  },
  beats: () => openSheet('beats'),
  'save-beat': () => {
    const entry = libraryEntry(beat, store.currentId);
    store.currentId = entry.id;
    store.dirty = false;
    persist(true);
    say('Saved “' + beat.name + '”');
    renderSheet();
  },
  'open-beat': target => {
    const entry = store.library.find(item => item.id === target.dataset.id);
    if (!entry) return;
    closeSheet();
    replaceBeat(readBeat(entry.beat), { id: entry.id });
  },
  'delete-beat': target => {
    const id = target.dataset.id;
    if (ui.confirmDelete !== id) {
      ui.confirmDelete = id;
      return renderSheet();
    }
    store.library = store.library.filter(item => item.id !== id);
    if (store.currentId === id) store.currentId = null;
    ui.confirmDelete = null;
    persist(true);
    renderSheet();
  },
  starter: target => {
    closeSheet();
    replaceBeat(starterBeat(target.dataset.id));
  },
  blank: () => {
    closeSheet();
    replaceBeat(blankBeat(beat.kit));
  },
  'share-link': () => shareLink(),
  surprise: () => {
    replaceBeat(randomBeat(Math.floor(Math.random() * 2 ** 32)));
    say('Here’s “' + beat.name + '” (' + kitOf(beat.kit).name + ')');
    if (!engine.playing) actions.play();
  },
  download: () => {
    ui.rendered = null;
    openSheet('download');
  },
  'export-bars': target => {
    ui.exportOptions.bars = Number(target.dataset.bars);
    ui.rendered = null;
    renderSheet();
  },
  'export-mode': target => {
    ui.exportOptions.mode = target.dataset.mode;
    ui.rendered = null;
    renderSheet();
  },
  'export-repeats': target => {
    ui.exportOptions.repeats = Number(target.dataset.repeats);
    ui.rendered = null;
    renderSheet();
  },
  'make-file': () => makeFile(),
  'save-file': () => ui.rendered && saveFile(ui.rendered.file),
  'share-file': () => ui.rendered && shareFile(ui.rendered.file),
  'save-midi': () => {
    const plan = exportPlan();
    saveFile(new File([encodeMidi(beat, plan)], fileName(beat, 'mid'), { type: 'audio/midi' }));
  },
  'open-shared': () => {
    const shared = ui.edit.beat;
    closeSheet();
    replaceBeat(shared);
  },
  'close-sheet': () => closeSheet(),
};

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!target || target.disabled) return;
  const action = actions[target.dataset.action];
  if (action) action(target);
});

// Holding a pad (in Advanced) opens its step settings; holding + or − changes the tempo quickly.
document.addEventListener('pointerdown', event => {
  const target = event.target.closest('[data-action="pad"], [data-action="tempo"]');
  if (!target) return;
  held = false;
  clearTimeout(holdTimer);
  clearInterval(holdRepeat);
  if (target.dataset.action === 'pad' && store.advanced) {
    holdTimer = setTimeout(() => {
      held = true;
      buzz();
      openSheet('step', { step: Number(target.dataset.step) });
    }, 450);
  } else if (target.dataset.action === 'tempo') {
    holdTimer = setTimeout(() => {
      held = true;
      holdRepeat = setInterval(() => changeTempo(Number(target.dataset.delta)), 70);
    }, 380);
  }
});

const endHold = () => {
  clearTimeout(holdTimer);
  clearInterval(holdRepeat);
};
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) document.addEventListener(type, endHold);
document.addEventListener('contextmenu', event => {
  if (event.target.closest('.pad, .nudge, .strike')) event.preventDefault();
});

const fields = {
  swing: value => update(beat, { swing: value / 100 }),
  reverb: value => update(beat, { reverb: value / 100 }),
  lofi: value => update(beat, { lofi: value / 100 }),
  volume: value => update(beat, { volume: value / 100 }),
  tempo: value => update(beat, { tempo: value }),
  key: value => update(beat, { key: value }),
  'mix-vol': value => setMix(beat, store.lane, { vol: value / 100 }),
  'mix-pan': value => setMix(beat, store.lane, { pan: value / 100 }),
};

document.addEventListener('input', event => {
  const field = event.target.dataset?.field;
  if (!field) return;
  if (field === 'name') {
    beat = update(beat, { name: event.target.value || 'My beat' });
    store.dirty = true;
    persist();
    return;
  }
  if (!fields[field]) return;
  edit(fields[field](Number(event.target.value)), { rerender: false });
  const out = document.querySelector(`[data-out="${field}"]`);
  if (out) {
    if (field === 'tempo') out.textContent = beat.tempo;
    else if (field === 'mix-pan') out.textContent = panLabel(beat.mixer[store.lane].pan);
    else out.textContent = event.target.value + '%';
  }
  if (field === 'tempo') {
    const readout = studio.querySelector('.readout strong');
    if (readout) readout.textContent = beat.tempo;
  }
});

document.addEventListener('change', event => {
  const field = event.target.dataset?.field;
  if (field === 'scale') edit(update(beat, { scale: event.target.value }));
  else if (field === 'key') render();
  else if (field === 'loop-ready') {
    ui.exportOptions.loopReady = event.target.checked;
    ui.rendered = null;
    renderSheet();
  }
});

studio.addEventListener('toggle', event => {
  if (event.target.matches('[data-panel]')) {
    store.panelClosed = !event.target.open;
    persist();
  }
}, true);

sheet.addEventListener('close', () => {
  ui.sheet = null;
  ui.edit = null;
});
sheet.addEventListener('click', event => {
  // A tap on the dimmed backdrop closes the sheet, but not the release of the hold that opened it.
  if (event.target === sheet && performance.now() - ui.openedAt > 500) closeSheet();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.playing) {
    endTake();
    engine.stop();
    render();
  }
  if (document.hidden) persist(true);
});

document.addEventListener('keydown', event => {
  if (event.code === 'Space' && !event.repeat && !event.target.closest('input, select, textarea, button, dialog')) {
    event.preventDefault();
    actions.play();
  }
});

// --- Start -----------------------------------------------------------------------------------------------------

function readSharedLink() {
  const match = location.hash.match(/^#beat=([A-Za-z0-9_-]+)$/);
  if (!match) return;
  history.replaceState(null, '', location.pathname + location.search);
  const shared = decodeShare(match[1]);
  if (shared) openSheet('shared', { beat: shared });
  else say('That beat link didn’t work');
}

notice.hidden = available;
engine.setBeat(beat);
render();
readSharedLink();
