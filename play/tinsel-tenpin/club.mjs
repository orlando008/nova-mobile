import {
  FULL,
  HZ,
  RIVALS,
  clamp,
  count,
  createGame,
  createRoll,
  stepRoll,
  rivalShot,
  frameIndex,
  recordRoll,
  marks,
  scores,
} from '../../carts/tinsel-tenpin/code.js';
import { loadLane, render } from './lane.mjs';
import { makeMusic } from './music.mjs';

const el = (id) => document.getElementById(id);
const key = 'nova-mobile.tinsel-tenpin.v1',
  audio = makeMusic();
const assets = new URL('../../carts/tinsel-tenpin/assets/', import.meta.url);
const ctx = el('lane').getContext('2d'),
  ratio = Math.min(2, devicePixelRatio || 1);
el('lane').width = 400 * ratio;
el('lane').height = 388 * ratio;
ctx.scale(ratio, ratio);
let stored = {};
try {
  stored = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
const state = {
  sound: stored.sound !== false,
  wins: clamp(Number.isInteger(stored.wins) ? stored.wins : 0, 0, 3),
  best: clamp(Number.isInteger(stored.best) ? stored.best : 0, 0, 300),
  session: null,
};
let mode = 'club',
  chosen = 0,
  solo = false,
  loaded = false,
  game,
  roll,
  shot,
  phase = 'aim',
  paused = false,
  drag = null;
let raf = 0,
  last = null,
  lag = 0,
  wait = 0,
  clock = 0,
  feedback = null;
function text(id, s) {
  const v = String(s);
  if (el(id).textContent !== v) el(id).textContent = v;
}
function store() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    text('notice', 'Progress is available for this visit. Browser storage is unavailable.');
  }
}
function restore(s) {
  if (
    !s ||
    !Number.isInteger(s.seed) ||
    !Number.isInteger(s.rival) ||
    s.rival < -1 ||
    s.rival > 2 ||
    !Array.isArray(s.rolls) ||
    s.rolls.length > 25
  )
    return null;
  const g = createGame(s.rival, s.seed);
  for (const mask of s.rolls) {
    if (g.done || !Number.isInteger(mask) || mask < 0 || mask > FULL || (mask & g.racks[g.turn]) !== mask)
      return null;
    if (g.turn === 1) rivalShot(g);
    recordRoll(g, mask);
  }
  return g.done ? null : g;
}
if (restore(stored.session)) state.session = stored.session;
function show(next) {
  mode = next;
  for (const id of ['club', 'play', 'result']) el(id).hidden = next !== id;
  document.body.classList.toggle('bowling', next === 'play');
  window.scrollTo(0, 0);
}
function labelSound() {
  text('sound', state.sound ? 'Sound on' : 'Sound off');
  el('sound').setAttribute('aria-pressed', String(state.sound));
}
el('sound').onclick = () => {
  state.sound = !state.sound;
  labelSound();
  store();
  if (mode === 'play' && !paused) audio.start(state.sound);
  else audio.stop();
};
function clubhouse() {
  cancelAnimationFrame(raf);
  audio.stop();
  show('club');
  el('solo').hidden = !solo;
  el('cup').hidden = solo;
  el('cup-tab').setAttribute('aria-pressed', String(!solo));
  el('solo-tab').setAttribute('aria-pressed', String(solo));
  const rival = RIVALS[chosen];
  el('opponents').replaceChildren(
    ...RIVALS.map((r, i) => {
      const b = document.createElement('button');
      b.className = 'pick';
      b.textContent = r.name.split(' ')[0];
      const badge = document.createElement('span');
      badge.textContent = i < state.wins ? '✓ Defeated' : i > state.wins ? 'Locked' : 'Challenger';
      b.append(badge);
      b.setAttribute('aria-pressed', String(i === chosen));
      b.onclick = () => {
        chosen = i;
        clubhouse();
      };
      return b;
    }),
  );
  text('rival-rank', rival.title);
  text('rival-name', rival.name);
  text('rival-style', rival.style);
  el('rival-art').src = new URL(rival.art + '.webp', assets);
  text(
    'challenge',
    chosen > state.wins
      ? 'Beat or tie ' + RIVALS[chosen - 1].name + ' to unlock.'
      : 'Three frames each · Match or beat ' + rival.name.split(' ')[0] + ' to win.',
  );
  text('personal', state.best ? 'Personal best · ' + state.best + ' / 300' : 'Ten frames · 300 possible');
  el('continue').hidden = !state.session;
  el('continue').disabled = !loaded;
  text(
    'start',
    !loaded
      ? 'Opening the lodge…'
      : solo
        ? 'Bowl ten frames →'
        : chosen > state.wins
          ? 'Opponent locked'
          : 'Challenge ' + rival.name.split(' ')[0] + ' →',
  );
  el('start').disabled = !loaded || (!solo && chosen > state.wins);
}
el('cup-tab').onclick = () => {
  solo = false;
  clubhouse();
};
el('solo-tab').onclick = () => {
  solo = true;
  clubhouse();
};
function fresh() {
  const seed = new Uint32Array(1);
  crypto.getRandomValues(seed);
  state.session = { rival: solo ? -1 : chosen, seed: seed[0], rolls: [] };
  store();
  openLane();
}
el('start').onclick = () => {
  if (state.session) el('replace').showModal();
  else fresh();
};
el('keep').onclick = () => el('replace').close();
el('new-game').onclick = () => {
  el('replace').close();
  fresh();
};
el('continue').onclick = openLane;
function openLane() {
  game = restore(state.session);
  if (!game) return;
  solo = game.rival === -1;
  if (!solo) chosen = game.rival;
  paused = false;
  drag = null;
  feedback = null;
  clock = 0;
  roll = null;
  shot = { aim: 0, hook: 0, power: 0.64 };
  text('mode-name', solo ? 'Ten-frame solo' : 'Christmas Cup · ' + RIVALS[chosen].name);
  show('play');
  audio.start(state.sound);
  nextBall();
  runClock();
}
const nameOf = (who) => (who === 0 ? 'Holly Evergreen' : RIVALS[game.rival].name);
function total(who) {
  return (
    scores(game.frames[who], game.limit)
      .filter((x) => x !== null)
      .at(-1) ?? 0
  );
}
function updateControls() {
  const active = phase === 'aim' && game.turn === 0 && !paused;
  for (const control of el('controls').querySelectorAll('button,input')) control.disabled = !active;
  el('controls').classList.toggle('busy', !active);
  el('pad').classList.toggle('pressed', !!drag);
  for (const b of document.querySelectorAll('[data-hook]'))
    b.setAttribute('aria-pressed', String(Number(b.dataset.hook) === shot.hook));
  el('aim').value = String(shot.aim);
  text('aim-read', shot.aim === 0 ? 'Center' : (shot.aim < 0 ? 'L ' : 'R ') + Math.abs(Math.round(shot.aim)));
  el('pad').querySelector('strong').textContent = drag
    ? 'Release to roll · ' + Math.round(shot.power * 100) + '%'
    : active
      ? 'Swipe up to bowl'
      : phase === 'rival'
        ? 'Opponent lining up…'
        : 'On the lane…';
}
function hud() {
  const who = phase === 'result' ? feedback.who : game.turn;
  const fs = game.frames[who],
    i = phase === 'result' ? feedback.frame : frameIndex(fs, game.limit);
  text('frame-title', 'Frame ' + Math.min(i + 1, game.limit) + ' of ' + game.limit);
  text('bowler', who === 0 ? 'Holly · You' : nameOf(who) + ' · Rival');
  text('roll-label', phase === 'result' ? 'Roll complete' : 'Ball ' + ((fs[i]?.length ?? 0) + 1));
  const mask = phase === 'result' ? feedback.remaining : game.racks[who];
  text('pin-status', count(mask) + ' pins standing');
  text('subtotal', total(0) + (solo ? '' : ' – ' + total(1)));
  updateControls();
}
function nextBall() {
  if (game.done) {
    finish();
    return;
  }
  roll = null;
  feedback = null;
  el('callout').hidden = true;
  phase = game.turn === 0 ? 'aim' : 'rival';
  wait = 0.63;
  shot = { aim: 0, hook: 0, power: 0.64 };
  text(
    'status',
    game.turn
      ? 'Watch ' + nameOf(1).split(' ')[0] + ' bowl.'
      : game.racks[0] === FULL
        ? 'Aim just beside the headpin to find the pocket.'
        : 'Line up the remaining pins for a spare.',
  );
  hud();
}
function bowl(input) {
  if (paused || roll || mode !== 'play') return;
  shot = { ...input };
  roll = createRoll(game.racks[game.turn], shot);
  phase = 'rolling';
  audio.roll();
  text('status', game.turn ? nameOf(1).split(' ')[0] + ' releases…' : 'Down the lane…');
  hud();
}
function settled() {
  const rest = roll.remaining;
  feedback = recordRoll(game, rest);
  state.session.rolls.push(rest);
  phase = 'result';
  wait = feedback.mark === 'X' ? 1.1 : 0.84;
  const fs = game.frames[feedback.who];
  let title =
    feedback.mark === 'X'
      ? 'Strike!'
      : feedback.mark === '/'
        ? 'Spare!'
        : roll.gutter
          ? 'Gutter ball'
          : feedback.pins === 0
            ? 'No pins'
            : feedback.pins + ' ' + (feedback.pins === 1 ? 'pin' : 'pins') + '!';
  const recentMarks = fs.flatMap((frame, i) => marks(frame, i === game.limit - 1)).slice(-3);
  if (recentMarks.join('') === 'XXX') title = 'Turkey!';
  text('call-title', title);
  text('call-detail', nameOf(feedback.who).split(' ')[0] + ' · Frame ' + (feedback.frame + 1));
  el('callout').hidden = false;
  audio.result(feedback.mark);
  text(
    'status',
    feedback.mark === 'X'
      ? 'Ten down in one roll.'
      : feedback.mark === '/'
        ? 'Clean rack on the second ball.'
        : feedback.end
          ? 'Frame complete.'
          : 'The standing pins stay on the deck.',
  );
  if (game.done) {
    saveFinish();
  } else store();
  hud();
}
function saveFinish() {
  if (solo) state.best = Math.max(state.best, total(0));
  else if (total(0) >= total(1)) state.wins = Math.max(state.wins, game.rival + 1);
  state.session = null;
  store();
}
function frame(now) {
  if (mode !== 'play' || paused) return;
  const dt = last === null ? 0 : Math.min(0.12, (now - last) / 1000);
  last = now;
  clock += dt;
  if (phase === 'rolling') {
    lag += dt * (game.turn === 1 ? 2.1 : 1);
    let hits = 0;
    while (lag >= 1 / HZ && !roll.done) {
      stepRoll(roll);
      hits += roll.hits.length;
      lag -= 1 / HZ;
    }
    if (hits) audio.hit(hits);
    if (roll.done) {
      lag = 0;
      settled();
    }
  } else if (phase === 'rival') {
    wait -= dt;
    if (wait <= 0) bowl(rivalShot(game));
  } else if (phase === 'result') {
    wait -= dt;
    if (wait <= 0) nextBall();
  }
  if (mode !== 'play') return;
  const who = phase === 'result' ? feedback.who : game.turn;
  render(ctx, {
    shot,
    roll,
    mask: game.racks[who],
    bowler: who === 0 ? 'holly' : RIVALS[chosen].art,
    color: who === 0 ? '#c53732' : RIVALS[chosen].color,
    t: clock,
    ready: phase === 'aim',
  });
  raf = requestAnimationFrame(frame);
}
function runClock() {
  cancelAnimationFrame(raf);
  last = null;
  lag = 0;
  raf = requestAnimationFrame(frame);
}
function cancelGesture() {
  if (drag) shot = { ...drag.original };
  drag = null;
  if (mode === 'play') updateControls();
}
el('aim').oninput = () => {
  shot.aim = Number(el('aim').value);
  updateControls();
};
for (const b of document.querySelectorAll('[data-hook]'))
  b.onclick = () => {
    shot.hook = Number(b.dataset.hook);
    updateControls();
  };
const pad = el('pad');
pad.onpointerdown = (e) => {
  if (e.button !== 0 || drag || phase !== 'aim' || paused) return;
  e.preventDefault();
  pad.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, original: { ...shot } };
  updateControls();
};
function dragTo(e) {
  const dx = e.clientX - drag.x,
    dy = drag.y - e.clientY;
  shot.aim = clamp(Math.round(drag.original.aim + (dx / Math.max(220, pad.clientWidth)) * 122), -65, 65);
  shot.power = Math.abs(dy) < 5 ? 0.64 : clamp(0.24 + Math.max(0, dy) / 86, 0.24, 1);
  updateControls();
}
pad.onpointermove = (e) => {
  if (drag?.id === e.pointerId) dragTo(e);
};
pad.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return;
  dragTo(e);
  drag = null;
  bowl(shot);
};
for (const ev of ['pointercancel', 'lostpointercapture'])
  pad.addEventListener(ev, (e) => {
    if (drag?.id === e.pointerId) cancelGesture();
  });
// Native button activation supports keyboard and assistive technology. Pointer clicks already released a ball.
pad.onclick = () => {
  if (phase === 'aim' && !paused) bowl(shot);
};
function pause(id = 'menu') {
  if (mode !== 'play' || paused) return;
  cancelGesture();
  paused = true;
  cancelAnimationFrame(raf);
  audio.stop();
  updateControls();
  if (id === 'sheet') makeSheet(el('scores'));
  el(id).showModal();
}
function unpause(id) {
  el(id).close();
  paused = false;
  audio.start(state.sound);
  hud();
  runClock();
}
el('pause').onclick = () => pause();
el('sheet-button').onclick = () => pause('sheet');
el('resume').onclick = () => unpause('menu');
el('close-sheet').onclick = () => unpause('sheet');
for (const id of ['menu', 'sheet'])
  el(id).oncancel = (e) => {
    e.preventDefault();
    unpause(id);
  };
el('return').onclick = () => {
  el('menu').close();
  paused = false;
  clubhouse();
};
window.addEventListener('blur', () => pause());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
document.addEventListener('keydown', (e) => {
  if (mode === 'play' && !paused && e.key === 'Escape') {
    e.preventDefault();
    pause();
  }
});
function makeSheet(container) {
  container.replaceChildren();
  for (let who = 0; who < (solo ? 1 : 2); who++) {
    const title = document.createElement('h3');
    title.className = 'scores-name';
    title.textContent = nameOf(who) + ' · ' + total(who);
    const grid = document.createElement('div');
    grid.className = 'score-grid';
    const fs = game.frames[who],
      s = scores(fs, game.limit);
    for (let i = 0; i < game.limit; i++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      const n = document.createElement('small'),
        rolls = document.createElement('b'),
        score = document.createElement('strong');
      n.textContent = 'F' + (i + 1);
      rolls.textContent = marks(fs[i] ?? [], i === game.limit - 1).join(' ');
      score.textContent = s[i] ?? '';
      cell.append(n, rolls, score);
      grid.append(cell);
    }
    container.append(title, grid);
  }
}
function finish() {
  cancelAnimationFrame(raf);
  audio.stop();
  show('result');
  const score = total(0),
    other = total(1),
    win = score >= other;
  text('result-mode', solo ? 'Ten-frame solo' : 'Christmas Cup · ' + RIVALS[chosen].title);
  text(
    'result-title',
    solo
      ? score === 300
        ? 'Perfect game!'
        : 'Game complete'
      : win
        ? chosen === 2
          ? 'Cup champions!'
          : 'Match won!'
        : 'Match complete',
  );
  text('result-score', solo ? score + ' / 300' : score + ' – ' + other);
  text(
    'result-line',
    solo
      ? 'Personal best: ' + state.best + ' points.'
      : win
        ? chosen === 2
          ? 'Holly takes home the North Pole Christmas Cup.'
          : RIVALS[chosen + 1].name + ' is ready on the next lane.'
        : 'Another game against ' + RIVALS[chosen].name + ' is waiting in the clubhouse.',
  );
  makeSheet(el('final-sheet'));
  text(
    'next',
    !solo && win && chosen < 2 ? 'Challenge ' + RIVALS[chosen + 1].name.split(' ')[0] + ' →' : 'Bowl again →',
  );
  el('next').onclick = () => {
    if (!solo && win && chosen < 2) chosen++;
    fresh();
  };
}
el('home').onclick = clubhouse;
labelSound();
clubhouse();
loadLane()
  .then(() => {
    loaded = true;
    clubhouse();
  })
  .catch(() => text('notice', 'The lodge artwork could not load. Refresh to try again.'));
