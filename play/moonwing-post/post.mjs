import {
  ROUTES,
  HZ,
  endX,
  step,
  createFlight,
  grade,
  readRecords,
  finishRecord,
  routeOpen,
} from '../../carts/moonwing-post/code.js';
import { loadPictures, draw } from './sky.mjs';
import { soundbox } from './sound.mjs';

const el = (id) => document.getElementById(id);
const assets = new URL('../../carts/moonwing-post/assets/', import.meta.url);
const key = 'nova-mobile.moonwing-post.v1',
  music = soundbox();
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
const record = readRecords(saved.routes);
let sound = saved.sound !== false,
  selected = 0,
  loaded = false,
  flight,
  mode = 'desk',
  started = false,
  held = false,
  paused = false;
let pointer = null,
  raf = 0,
  last = null,
  lag = 0,
  effects = [],
  feedbackUntil = 0;
const ctx = el('sky').getContext('2d');
const ratio = Math.min(2, window.devicePixelRatio || 1);
el('sky').width = Math.round(400 * ratio);
el('sky').height = Math.round(336 * ratio);
ctx.scale(ratio, ratio);
const nums = ['I', 'II', 'III'],
  short = ['The Vale', 'The Falls', 'The Crown'];
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ sound, routes: record }));
  } catch {
    el('notice').textContent = 'Mail is kept for this visit. This browser could not save the postbook.';
  }
}
function text(id, value) {
  if (el(id).textContent !== value) el(id).textContent = value;
}
function button(label, handler) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = handler;
  return b;
}
function imageAt(element, route, percent = 20) {
  element.style.backgroundImage = 'url("' + new URL(ROUTES[route].art + '.webp', assets) + '")';
  element.style.backgroundPosition = percent + '% center';
}
function show(next) {
  mode = next;
  for (const id of ['desk', 'flight', 'result']) el(id).hidden = id !== next;
  document.body.classList.toggle('flying', next === 'flight');
  window.scrollTo(0, 0);
}
function countMail() {
  return record.reduce(
    (total, r, index) => total + ROUTES[index].letters.filter((_, stop) => r.stamps & (1 << stop)).length,
    0,
  );
}
function schedule() {
  const r = ROUTES[selected],
    open = routeOpen(selected, record),
    best = record[selected];
  el('route-picks').replaceChildren(
    ...short.map((name, i) => {
      const b = button(nums[i] + ' · ' + name, () => {
        selected = i;
        schedule();
      });
      b.setAttribute('aria-pressed', String(i === selected));
      return b;
    }),
  );
  imageAt(el('route-art'), selected);
  text('route-no', 'Route ' + nums[selected] + ' / Air mail');
  text('route-time', r.time);
  text('route-name', r.name);
  text('route-story', r.brief);
  text('route-goal', 'Deliver ' + r.goal + ' of 5');
  text('route-best', best.medal ? best.medal + ' · ' + best.score + ' pts' : '5 letters aboard');
  text(
    'start',
    !open
      ? 'Complete ' + ROUTES[selected - 1].name + ' to open'
      : loaded
        ? 'Fly this route →'
        : 'Loading flight…',
  );
  el('start').disabled = !loaded || !open;
  text('count', countMail() + '/15');
}
function portrait(element, route, stop) {
  element.classList.add('portrait');
  element.style.backgroundPosition = stop * 25 + '% ' + route * 50 + '%';
}
function letter(route, i) {
  const [place, who, note] = ROUTES[route].letters[i];
  imageAt(el('mail-picture'), route, 5 + i * 22);
  portrait(el('mail-portrait'), route, i);
  text('mail-stamp', 'Postmarked · ' + ROUTES[route].name);
  text('mail-title', place);
  text('mail-message', '“' + note + '”');
  text('sender', '— ' + who);
  el('letter-sheet').showModal();
}
el('close').onclick = () => el('letter-sheet').close();
function mailbox() {
  const box = el('letters');
  box.replaceChildren();
  for (const [r, route] of ROUTES.entries()) {
    const title = document.createElement('h3');
    title.textContent = route.name;
    box.append(title);
    route.letters.forEach(([name], i) => {
      const got = !!(record[r].stamps & (1 << i));
      const b = button('', () => letter(r, i));
      b.disabled = !got;
      b.className = 'stamp-card';
      const pic = document.createElement('span');
      pic.className = 'mini-art';
      if (got) portrait(pic, r, i);
      else pic.textContent = '✉';
      const no = document.createElement('span');
      no.className = 'stamp-index';
      no.textContent = got ? 'Postmarked' : 'Awaiting mail';
      const t = document.createElement('strong');
      t.textContent = name;
      b.append(pic, no, t);
      box.append(b);
    });
  }
}
function desk(book = false) {
  music.stop();
  show('desk');
  el('routes').hidden = book;
  el('book').hidden = !book;
  el('routes-tab').setAttribute('aria-pressed', String(!book));
  el('book-tab').setAttribute('aria-pressed', String(book));
  schedule();
  if (book) mailbox();
}
el('routes-tab').onclick = () => desk();
el('book-tab').onclick = () => desk(true);
function soundLabel() {
  text('sound', sound ? 'Sound on' : 'Sound off');
  el('sound').setAttribute('aria-pressed', String(sound));
}
el('sound').onclick = () => {
  sound = !sound;
  soundLabel();
  save();
  if (mode === 'flight' && !paused && started) music.start(selected, sound);
};
function release() {
  held = false;
  pointer = null;
  el('wing').classList.remove('down');
}
function launch() {
  if (!loaded || !routeOpen(selected, record)) return;
  flight = createFlight(selected);
  effects = [];
  feedbackUntil = 0;
  started = false;
  paused = false;
  release();
  show('flight');
  text('flight-id', 'Route ' + nums[selected] + ' / ' + ROUTES[selected].time);
  text('flight-name', ROUTES[selected].name);
  text('advice', ROUTES[selected].advice);
  text('feedback', '');
  el('ready').hidden = false;
  el('stops').replaceChildren(...Array.from({ length: 5 }, () => document.createElement('i')));
  el('charge-lights').replaceChildren(...Array.from({ length: 3 }, () => document.createElement('i')));
  paint();
  el('wing').focus({ preventScroll: true });
}
el('start').onclick = launch;
function paint() {
  draw(ctx, flight, held, effects);
  text('points', String(flight.score));
  Array.from(el('stops').children).forEach((p, i) => {
    p.className = i >= flight.next ? '' : flight.delivered[i] ? 'sent' : 'lost';
    p.textContent = i >= flight.next ? '' : flight.delivered[i] ? '✓' : '×';
  });
  el('stops').setAttribute(
    'aria-label',
    flight.hits + ' letters delivered, ' + flight.next + ' stops passed',
  );
  Array.from(el('charge-lights').children).forEach((p, i) => p.classList.toggle('on', i < flight.charge));
  text(
    'charge-name',
    flight.charge === 3 ? 'Express ready · wider ring' : 'Express sparks · ' + flight.charge + ' of 3',
  );
  el('distance').style.width = Math.min(100, (flight.x / endX(selected)) * 100) + '%';
  if (flight.tick >= feedbackUntil) {
    text('feedback', '');
    el('arrival-stamp').hidden = true;
  }
}
function handle(event) {
  effects.push({ ...event, tick: flight.tick });
  music.notice(event.type);
  if (event.type === 'spark') return;
  el('arrival-stamp').hidden = true;
  let message;
  if (event.type === 'charged') message = 'Express ready!';
  else if (event.type === 'squall') message = 'Squall! Hold to lift';
  else if (event.type === 'miss') message = 'Missed · ' + ROUTES[selected].letters[event.i][0];
  else {
    message =
      (event.type === 'perfect' ? 'Bullseye!' : 'Delivered!') + ' ' + ROUTES[selected].letters[event.i][0];
    portrait(el('arrival-stamp'), selected, event.i);
    el('arrival-stamp').hidden = false;
    record[selected].stamps |= 1 << event.i;
    save();
  }
  text('feedback', message);
  feedbackUntil = flight.tick + 85;
}
function frame(now) {
  if (paused || mode !== 'flight' || !started) return;
  if (last !== null) lag += Math.min(now - last, 120);
  last = now;
  while (lag >= 1000 / HZ && !flight.done) {
    step(flight, held);
    for (const e of flight.events) handle(e);
    lag -= 1000 / HZ;
  }
  effects = effects.filter((e) => flight.tick - e.tick <= HZ);
  paint();
  if (flight.done) finish();
  else raf = requestAnimationFrame(frame);
}
function clock() {
  cancelAnimationFrame(raf);
  last = null;
  lag = 0;
  raf = requestAnimationFrame(frame);
}
function press() {
  if (mode !== 'flight' || paused) return;
  held = true;
  el('wing').classList.add('down');
  if (!started) {
    started = true;
    el('ready').hidden = true;
    music.start(selected, sound);
    clock();
  }
}
for (const ctrl of [el('wing'), el('sky')]) {
  ctrl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pointer !== null || paused || mode !== 'flight') return;
    e.preventDefault();
    ctrl.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    press();
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    ctrl.addEventListener(ev, (e) => {
      if (e.pointerId === pointer) release();
    });
}
function pause() {
  if (mode !== 'flight' || paused) return;
  paused = true;
  release();
  cancelAnimationFrame(raf);
  music.stop();
  text('pause-help', ROUTES[selected].advice + ' Replies already delivered are saved.');
  el('pause-sheet').showModal();
}
function resume() {
  el('pause-sheet').close();
  paused = false;
  el('wing').focus({ preventScroll: true });
  if (started) {
    music.start(selected, sound);
    clock();
  }
}
el('pause').onclick = pause;
el('resume').onclick = resume;
el('pause-sheet').oncancel = (e) => {
  e.preventDefault();
  resume();
};
el('leave').onclick = () => {
  el('pause-sheet').close();
  paused = false;
  desk();
};
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
document.addEventListener('keydown', (e) => {
  if (mode !== 'flight' || paused || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Escape') {
    e.preventDefault();
    pause();
    return;
  }
  if (
    (e.code === 'Space' && [el('wing'), document.body].includes(document.activeElement)) ||
    e.code === 'ArrowUp'
  ) {
    e.preventDefault();
    if (!e.repeat) press();
  }
});
document.addEventListener('keyup', (e) => {
  if (mode === 'flight' && pointer === null && (e.code === 'Space' || e.code === 'ArrowUp')) release();
});
function finish() {
  release();
  music.stop();
  finishRecord(flight, record[selected]);
  save();
  show('result');
  const r = ROUTES[selected],
    success = flight.hits >= r.goal,
    next = selected < 2 && routeOpen(selected + 1, record);
  imageAt(el('arrival-art'), selected, 12);
  text('arrival-time', r.time + ' · Flight report');
  text('arrival-name', r.name);
  text('rank', grade(flight) === 'Practice' ? 'Sorting office' : grade(flight) + ' postmark');
  text(
    'result-heading',
    success ? (selected === 2 ? 'The comet has arrived' : 'Mail run complete') : 'Another flight awaits',
  );
  text(
    'result-text',
    success
      ? selected === 2
        ? 'From every rooftop below, a lantern answers the comet. Your letters brought the whole valley out to see it.'
        : ROUTES[selected + 1].name + ' is open for the next mail run.'
      : 'Your delivered letters are in the postbook. Land ' +
          r.goal +
          ' deliveries in one flight to complete this route.',
  );
  el('result-stats').replaceChildren(
    ...[flight.hits + '/5 delivered', flight.perfect + ' bullseyes', flight.score + ' pts'].map((s) => {
      const span = document.createElement('span');
      span.textContent = s;
      return span;
    }),
  );
  const i = flight.delivered.lastIndexOf(true);
  el('reply').replaceChildren();
  if (i >= 0)
    el('reply').append(button('Read the reply from ' + r.letters[i][0] + ' →', () => letter(selected, i)));
  text(
    'continue',
    next
      ? 'Fly ' + ROUTES[selected + 1].name + ' →'
      : success
        ? 'Open return mail →'
        : 'Try the route again →',
  );
  el('continue').onclick = () => {
    if (next) {
      selected++;
      launch();
    } else if (success) desk(true);
    else launch();
  };
  el('again').hidden = !next && !success;
}
el('again').onclick = launch;
el('to-book').onclick = () => desk(true);
el('to-desk').onclick = () => desk();
soundLabel();
schedule();
loadPictures()
  .then(() => {
    loaded = true;
    schedule();
  })
  .catch(() => {
    text('notice', 'The flight artwork could not load. Refresh to try again.');
  });
