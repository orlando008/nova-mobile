import { COURSES, HZ, start, step, adjusted, medal, spinTicks, clamp } from '../../carts/snowline/code.js';
import { drawScene } from './slope.mjs';
const $ = (id) => document.getElementById(id);
const atlas = new Image();
atlas.src = '../../carts/snowline/assets/ranges.webp';
const key = 'nova.snowline.v1';
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
const runs = COURSES.map((c, i) => {
  const r = saved.runs?.[i];
  if (!r || !Number.isFinite(r.time) || r.time <= 0) return null;
  const track =
    Array.isArray(r.track) &&
    r.track.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))
      ? r.track
      : null;
  return { time: r.time, track };
});
let sound = saved.sound !== false,
  ghost = saved.ghost !== false;
let selected = Number.isInteger(saved.selected) && COURSES[saved.selected] ? saved.selected : 0;
let audio,
  wind,
  game,
  screen = 'lodge',
  startTicks = 0,
  frame = 0,
  previous = 0,
  lag = 0,
  ghostTrack;
let steer = 0,
  pointer = null,
  anchor = 0,
  jump = false,
  pressed = new Set();
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ runs, sound, ghost, selected }));
  } catch {
    $('notice').textContent = 'Records are available for this visit only.';
  }
}
function write(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}
function time(s) {
  const n = Math.round(s * 100);
  return (
    Math.floor(n / 6000) +
    ':' +
    String(Math.floor(n / 100) % 60).padStart(2, '0') +
    '.' +
    String(n % 100).padStart(2, '0')
  );
}
function enableSound() {
  if (!sound) return;
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const samples = noise.getChannelData(0);
      for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1;
      const source = audio.createBufferSource(),
        filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 820;
      wind = audio.createGain();
      wind.gain.value = 0;
      source.buffer = noise;
      source.loop = true;
      source.connect(filter);
      filter.connect(wind);
      wind.connect(audio.destination);
      source.start();
    }
    audio.resume().catch(() => {});
  } catch {}
}
function tone(hz, delay = 0, duration = 0.22) {
  if (!audio || !sound) return;
  const o = audio.createOscillator(),
    a = audio.createGain(),
    now = audio.currentTime + delay;
  o.frequency.value = hz;
  o.type = hz < 180 ? 'triangle' : 'sine';
  a.gain.setValueAtTime(0.001, now);
  a.gain.exponentialRampToValueAtTime(0.073, now + 0.015);
  a.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  o.connect(a);
  a.connect(audio.destination);
  o.start(now);
  o.stop(now + duration + 0.01);
}
function noiseLevel(level) {
  if (wind) wind.gain.setTargetAtTime(sound ? level : 0, audio.currentTime, 0.08);
}
function settings() {
  write('sound', sound ? 'Sound on' : 'Sound off');
  write('audio', $('sound').textContent);
  write('ghost', ghost ? 'Ghost on' : 'Ghost off');
}
function toggleSound() {
  sound = !sound;
  enableSound();
  noiseLevel(0);
  tone(580);
  settings();
  save();
}
$('sound').onclick = $('audio').onclick = toggleSound;
$('ghost').onclick = () => {
  ghost = !ghost;
  settings();
  save();
};
function choose(i) {
  selected = i;
  for (const [index, b] of [...$('courses').children].entries())
    b.setAttribute('aria-pressed', String(i === index));
  $('start').firstChild.textContent = 'Ride ' + COURSES[i].name + ' ';
}
function lodge() {
  screen = 'lodge';
  $('panel').close();
  $('race').hidden = true;
  $('lodge').hidden = false;
  $('courses').replaceChildren();
  COURSES.forEach((course, i) => {
    const b = document.createElement('button');
    b.className = 'run';
    const picture = document.createElement('span');
    picture.className = 'preview';
    picture.style.setProperty('--y', i * 50 + '%');
    const label = document.createElement('div'),
      name = document.createElement('strong'),
      info = document.createElement('small');
    name.textContent = course.name;
    info.textContent = course.grade + ' · ' + course.length + ' m';
    label.append(name, info);
    const mark = document.createElement('div');
    mark.className = 'mark';
    mark.textContent = runs[i] ? time(runs[i].time) : course.light;
    if (runs[i]) {
      const m = document.createElement('small');
      m.textContent = medal(i, runs[i].time);
      mark.append(m);
    }
    b.append(picture, label, mark);
    b.onclick = () => {
      choose(i);
      save();
    };
    $('courses').append(b);
  });
  choose(selected);
  settings();
  window.scrollTo(0, 0);
}
function clearInput() {
  pointer = null;
  steer = 0;
  jump = false;
  pressed.clear();
  $('thumb').style.transform = '';
}
function panel(type) {
  clearInput();
  noiseLevel(0);
  cancelAnimationFrame(frame);
  screen = type;
  const help = type === 'help',
    results = type === 'results';
  $('tips').hidden = !help;
  $('results').hidden = !results;
  $('options').hidden = type !== 'pause';
  $('retry').hidden = type !== 'pause';
  $('return').hidden = help;
  write('eyebrow', help ? 'Snowline' : COURSES[selected].name);
  write(
    'title',
    help ? 'How to ride' : results ? medal(selected, adjusted(game)) + ' medal' : 'Run paused',
  );
  write('primary', help ? 'Got it' : results ? 'Ride again →' : 'Resume →');
  $('panel').showModal();
  $('panel').scrollTop = 0;
}
function finish() {
  const t = adjusted(game),
    last = runs[selected]?.time;
  const best = !last || t < last;
  if (best) {
    runs[selected] = { time: t, track: game.track };
    save();
  }
  write('score', time(t));
  const c = COURSES[selected];
  write('record', (best ? 'Personal best' : 'Best ' + time(last)) + ' · Gold at ' + time(c.gold));
  $('summary').replaceChildren();
  for (const [a, b] of [
    ['Run time', time(game.tick / HZ)],
    ['Gates ' + game.gates + '/' + game.total, '+' + (game.missed * 1.5).toFixed(2) + ' s'],
    ['Spins landed · ' + game.spins, '−' + (game.spins * 0.55).toFixed(2) + ' s'],
    ['Best gate streak', game.bestStreak],
    ['Wipeouts', game.crashes],
  ]) {
    const dt = document.createElement('dt'),
      dd = document.createElement('dd');
    dt.textContent = a;
    dd.textContent = b;
    $('summary').append(dt, dd);
  }
  panel('results');
  [392, 494, 587, 784].forEach((n, i) => tone(n, i * 0.1, 0.45));
}
function tick() {
  if (startTicks > 0) {
    if (startTicks % HZ === 0) tone(440);
    if (--startTicks === 0) tone(880, 0, 0.35);
    return;
  }
  const dir =
    Number(pressed.has('ArrowRight') || pressed.has('d')) -
    Number(pressed.has('ArrowLeft') || pressed.has('a'));
  step(game, dir || steer, jump);
  jump = false;
  const f = game.flash;
  if (f?.at === game.tick) {
    if (f.kind === 'gate') tone(520 + Math.min(8, game.streak) * 44);
    if (f.kind === 'hit' || f.kind === 'miss') tone(106, 0, 0.35);
    if (f.kind === 'air' || f.kind === 'trick') {
      tone(660);
      tone(990, 0.09);
    }
  }
}
function paint() {
  const g = game,
    c = COURSES[selected];
  drawScene($('view'), atlas, g, ghost ? ghostTrack : null, g.tick / HZ);
  write('time', time(g.tick / HZ));
  write('gates', g.gates + ' / ' + g.total);
  write('speed', (startTicks ? 0 : Math.round(g.speed * 3.6)) + ' km/h');
  write('left', Math.ceil(c.length - g.d) + ' m left');
  $('bar').style.width = (g.d / c.length) * 100 + '%';
  $('count').hidden = !startTicks && g.tick > 24;
  write('count', startTicks ? String(Math.ceil(startTicks / HZ)) : 'GO');
  const f = g.flash;
  $('call').hidden = !f || g.tick - f.at > 53;
  if (f) {
    write('call', f.text);
    $('call').dataset.type = f.kind;
  }
  const safe = g.air >= spinTicks;
  $('air').hidden = !g.air;
  if (g.air) {
    write(
      'air-label',
      g.spin ? 'Rotating' : g.pending === 2 ? '720° · Land it' : safe ? 'Spin ready' : 'Land it',
    );
    const meter = $('air').querySelector('i');
    meter.style.width = (g.air / g.duration) * 100 + '%';
    meter.style.backgroundColor = safe ? '#76ebab' : '#ffd15a';
  }
  write('jump', g.stun ? 'Hold' : g.spin || g.pending === 2 ? '···' : g.air ? 'Spin' : 'Jump');
  $('jump').className = g.air ? (safe ? 'spin' : 'risk') : '';
  noiseLevel(startTicks ? 0 : (0.043 * g.speed) / c.limit + Math.abs(g.vx) * 0.002);
}
function loop(now) {
  if (screen !== 'race') return;
  lag += previous ? Math.min(0.15, (now - previous) / 1000) : 0;
  previous = now;
  while (lag >= 1 / HZ && !game.done) {
    tick();
    lag -= 1 / HZ;
  }
  paint();
  if (game.done) finish();
  else frame = requestAnimationFrame(loop);
}
function resume() {
  $('panel').close();
  screen = 'race';
  previous = 0;
  lag = 0;
  clearInput();
  enableSound();
  frame = requestAnimationFrame(loop);
}
async function begin() {
  enableSound();
  try {
    await atlas.decode();
  } catch {
    if (!atlas.naturalWidth) {
      lodge();
      write('notice', 'Could not load the mountain art. Refresh to retry.');
      return;
    }
  }
  cancelAnimationFrame(frame);
  game = start(selected);
  startTicks = 2 * HZ;
  ghostTrack = runs[selected]?.track;
  $('lodge').hidden = true;
  $('race').hidden = false;
  write('name', COURSES[selected].name);
  window.scrollTo(0, 0);
  resume();
  paint();
}
$('help').onclick = () => panel('help');
$('pause').onclick = () => panel('pause');
$('primary').onclick = () => {
  if (screen === 'pause') resume();
  else if (screen === 'help') lodge();
  else begin();
};
$('start').onclick = $('retry').onclick = begin;
$('return').onclick = lodge;
$('panel').oncancel = (e) => {
  e.preventDefault();
  if (screen === 'pause') resume();
  else lodge();
};
function pop() {
  if (screen === 'race' && !startTicks) jump = true;
}
$('jump').onpointerdown = (e) => {
  e.preventDefault();
  pop();
};
$('jump').onclick = (e) => {
  if (!e.detail) pop();
};
for (const pad of [$('view'), $('pad')]) {
  pad.onpointerdown = (e) => {
    if (screen !== 'race' || pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    anchor = e.clientX;
    pad.setPointerCapture(pointer);
  };
  pad.onpointermove = (e) => {
    if (e.pointerId !== pointer) return;
    const distance = Math.min(66, $('pad').clientWidth * 0.28);
    steer = clamp((e.clientX - anchor) / distance, -1, 1);
    anchor = e.clientX - steer * distance;
    $('thumb').style.transform = 'translateX(' + steer * distance + 'px)';
  };
  for (const name of ['lostpointercapture', 'pointercancel', 'pointerup'])
    pad.addEventListener(name, (e) => {
      if (e.pointerId === pointer) {
        pointer = null;
        steer = 0;
        $('thumb').style.transform = '';
      }
    });
}
window.addEventListener('keydown', (e) => {
  if (screen !== 'race') return;
  if (e.key === 'Escape') {
    e.preventDefault();
    panel('pause');
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) pop();
  }
  if (['a', 'd', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    pressed.add(e.key);
  }
});
window.addEventListener('keyup', (e) => pressed.delete(e.key));
function pause() {
  if (screen === 'race') panel('pause');
}
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
lodge();
