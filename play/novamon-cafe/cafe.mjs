import { CONFIG as C, SPECIES, STATIONS, ROOMS, DECOR } from '../../carts/novamon-cafe/assets/data.mjs?v=4';
import {
  newCafe, advance, catchUp, resumeClock, isNight, untilLightChange, menuDishes, treat, assign, rest, rename, rush, buyRoom, upgradeStation,
  buyDecor, placeDecor, setMenu, befriend,
} from '../../carts/novamon-cafe/code.js?v=4';
import { cue, setAudio, unlock } from './audio.mjs?v=3';
import { defaultSave, load, store, combineSummaries } from './save.mjs?v=3';
import { bindStaffDrag } from './staff-drag.mjs';
import * as view from './views.mjs?v=5';

const main = document.querySelector('#main');
const sheet = document.querySelector('#sheet');
const nav = document.querySelector('#nav');
const account = document.querySelector('#account');
const level = document.querySelector('#level-value');
const xp = document.querySelector('#xp');
const coins = document.querySelector('#coins');
const phase = document.querySelector('#phase');
const phaseIcon = document.querySelector('#phase-icon');
const phaseValue = document.querySelector('#phase-value');
const note = document.querySelector('#storage-note');
const toast = document.querySelector('#announcement');
const display = new WeakMap();
let { save, available } = load();
let page = 'title';
let selected = null;
let requestedStation = null;
let toastTimer;
let bookTab = 'mons';
let missingOnly = false;
const cancelStaffDrag = bindStaffDrag(main, moveStaff);

function persist() {
  available = store(save);
  note.hidden = available;
}

function state() {
  return save.cafe;
}

function localDate(date) {
  const pad = value => String(value).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function calendarFor(from, now) {
  const first = new Date(from);
  const calendar = [{ at: from, date: localDate(first) }];
  const midnight = new Date(from);
  midnight.setHours(24, 0, 0, 0);
  const creditedUntil = Math.min(now, from + C.awayCap * 1000);
  while (midnight.getTime() <= creditedUntil) {
    calendar.push({ at: midnight.getTime(), date: localDate(midnight) });
    midnight.setHours(24, 0, 0, 0);
  }
  const today = localDate(new Date(now));
  if (today !== calendar.at(-1).date) calendar.push({ at: now, date: today });
  return calendar;
}

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
}

function paintStatus() {
  const cafe = state();
  const open = Boolean(cafe && page !== 'title' && page !== 'starter');
  account.hidden = !open;
  nav.hidden = !open;
  note.hidden = available;
  if (!open) return;
  const ceiling = C.levelXp[cafe.level];
  const floor = C.levelXp[cafe.level - 1];
  level.textContent = 'Level ' + cafe.level;
  xp.max = ceiling ? ceiling - floor : 1;
  xp.value = ceiling ? cafe.xp - floor : 1;
  xp.setAttribute('aria-valuetext', ceiling ? cafe.xp + ' of ' + ceiling + ' experience' : 'Level ' + cafe.level);
  const night = isNight(cafe);
  phase.hidden = cafe.nightStart == null;
  const minutes = Math.ceil(untilLightChange(cafe) / 60);
  phaseIcon.textContent = night ? '☾ ' : '☀ ';
  phaseValue.textContent = (night ? 'Night' : 'Day') + ' · ' + minutes + 'm';
  document.body.classList.toggle('is-night', night);
  coins.textContent = '◉ ' + cafe.coins.toLocaleString('en-US');
  coins.setAttribute('aria-label', cafe.coins + ' coins');
}

function sync(key, markup) {
  const el = main.querySelector('[data-live="' + key + '"]');
  if (!el || display.get(el) === markup) return;
  el.innerHTML = markup;
  display.set(el, markup);
}

function refreshScene() {
  const cafe = state();
  for (const room of Object.keys(cafe.rooms)) {
    sync('stations-' + room, view.liveStations(cafe, room));
    sync('customers-' + room, view.liveCustomers(cafe, room));
  }
  sync('visitors', view.liveVisitors(cafe));
  sync('rest', view.liveRest(cafe));
  sync('opening', view.opening(cafe));
  sync('daily', view.dailyRibbon(cafe));
  sync('service', view.service(cafe));
  for (const meter of main.querySelectorAll('progress[data-order]')) {
    const order = cafe.orders.find(job => job.id === Number(meter.dataset.order));
    if (order) meter.value = meter.max - order.remaining;
  }
}

function render({ focus = false } = {}) {
  cancelStaffDrag();
  const cafe = state();
  main.dataset.page = page;
  switch (page) {
    case 'title': main.innerHTML = view.title(Boolean(cafe)); break;
    case 'starter': main.innerHTML = view.starters(); break;
    case 'cafe':
      main.innerHTML = view.scene(cafe);
      refreshScene();
      break;
    case 'staff': main.innerHTML = view.staffScreen(cafe, selected, requestedStation); break;
    case 'build': main.innerHTML = view.build(cafe); break;
    case 'menu': main.innerHTML = view.menu(cafe); break;
    case 'book': main.innerHTML = view.book(cafe, bookTab, missingOnly); break;
  }
  paintStatus();
  for (const button of nav.querySelectorAll('button')) {
    if (button.dataset.action === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  document.body.classList.toggle('reduce-motion', save.settings.reducedMotion);
  setAudio(save.settings, page !== 'title', cafe ? isNight(cafe) : false);
  if (focus) {
    const heading = main.querySelector('h1');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

function go(next) {
  if (sheet.open) sheet.close();
  if (next !== page) {
    page = next;
    window.scrollTo(0, 0);
    render({ focus: true });
  } else render();
}

function show({ title, body }, kind = '') {
  sheet.dataset.kind = kind;
  sheet.innerHTML = '<header><h2 id="sheet-title">' + title + '</h2>' + view.btn('close', '×', {
    attrs: ' aria-label="Close"',
  }) + '</header><div class="sheet-body">' + body + '</div>';
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

function saveCafe(cafe, sound) {
  if (cafe === state()) return false;
  save.cafe = cafe;
  persist();
  if (sound) cue(sound);
  return true;
}

function change(cafe, sound) {
  if (!saveCafe(cafe, sound)) return;
  if (sheet.open) sheet.close();
  render();
}

function moveStaff(mon, { station, slot }) {
  if (!mon) return;
  const cafe = state();
  const next = assign(cafe, mon, station ?? null, slot === undefined ? undefined : Number(slot));
  if (saveCafe(next, 'place')) {
    announce(escName(mon) + ' moved to ' + (station ? STATIONS[station].name : 'the Meadow') + '.');
  }
  selected = null;
  requestedStation = null;
  render();
}

const escName = id => state().mons[id].nickname;

function settings() {
  const slider = (id, label) => '<label>' + label + ' <input type="range" min="0" max="1" step=".05" data-setting="' + id +
    '" value="' + save.settings[id] + '"></label>';
  const tick = (id, label) => '<label>' + label + ' <input type="checkbox" data-setting="' + id +
    '"' + (save.settings[id] ? ' checked' : '') + '></label>';
  show({
    title: 'Settings',
    body: '<div class="settings">' + slider('music', 'Music') + slider('sfx', 'Sound effects') +
      tick('haptics', 'Haptics') + tick('reducedMotion', 'Reduced motion') + '</div>' +
      '<div class="split">' + view.btn('how', 'How to play') + view.btn('title', 'Title screen') + '</div>' +
      (state() ? view.btn('confirm-reset', 'Start over', { className: 'secondary' }) : ''),
  });
}

function returnToCafe() {
  const now = Date.now();
  if (save.away && sheet.open && sheet.dataset.kind === 'recap') return;
  const { cafe, summary } = catchUp(state(), now, calendarFor(state().clock, now));
  save.cafe = cafe;
  save.away = combineSummaries(save.away, summary);
  persist();
  if (page === 'title') go('cafe');
  else render();
  if (save.away) show(view.awayCard(cafe, save.away), 'recap');
  else showNewAward();
}

function showNewAward() {
  if (!state()?.golden || save.goldenSeen || sheet.open || page === 'title') return;
  save.goldenSeen = true;
  persist();
  cue('golden');
  show(view.goldenCard(state()));
}

function collect() {
  if (!save.away) return;
  const now = Math.max(state().clock, Date.now());
  save.cafe = advance(resumeClock(state(), now), now, calendarFor(now, now));
  save.away = null;
  sheet.dataset.kind = '';
  persist();
}

const actions = {
  start: () => go('starter'),
  title: () => { if (state()) persist(); go('title'); },
  continue: returnToCafe,
  collect: () => { collect(); sheet.close(); },
  choose: data => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const now = Date.now();
    save.cafe = newCafe({ seed, now, starter: data.mon, date: localDate(new Date(now)) });
    persist();
    go('cafe');
  },
  cafe: () => go('cafe'),
  staff: () => { requestedStation = null; go('staff'); },
  build: () => go('build'),
  menu: () => go('menu'),
  book: () => go('book'),
  'book-tab': data => {
    bookTab = data.tab;
    render();
    main.querySelector('[data-action="book-tab"][aria-pressed="true"]').focus({ preventScroll: true });
  },
  'book-missing': () => {
    missingOnly = !missingOnly;
    render();
    main.querySelector('[data-action="book-missing"]').focus({ preventScroll: true });
  },
  'missing-mon': data => show(view.missingMon(state(), data.mon)),
  daily: () => show(view.dailyCard(state()), 'daily'),
  'offer-special': data => {
    if (saveCafe(setMenu(state(), data.dish, true), 'place')) {
      if (page === 'cafe') refreshScene();
      show(view.dailyCard(state()), 'daily');
    }
  },
  golden: () => show(view.goldenCard(state())),
  'golden-done': () => sheet.close(),
  close: () => sheet.close(),
  settings,
  how: () => show(view.help()),
  'confirm-reset': () => show({
    title: 'Start a new café?',
    body: '<p>This erases this café and its progress from this device.</p>' +
      view.btn('reset', 'Erase café progress', { className: 'primary' }),
  }),
  reset: () => {
    save = { ...defaultSave(), settings: save.settings };
    selected = null;
    requestedStation = null;
    bookTab = 'mons';
    missingOnly = false;
    persist();
    go('title');
  },
  mon: data => show(view.monCard(state(), data.mon)),
  treat: data => {
    if (!saveCafe(treat(state(), data.mon), 'tap')) return;
    sheet.close();
    render();
    announce('A treat for ' + escName(data.mon) + ' is in the kitchen.');
  },
  rest: data => {
    const next = rest(state(), data.mon);
    if (next === state()) announce('The staff bench is full.');
    else change(next, 'tap');
  },
  rename: data => show({
    title: 'Rename ' + view.esc(escName(data.mon)),
    body: '<form id="rename" data-mon="' + data.mon + '"><label>Nickname <input name="nickname" required maxlength="20" value="' +
      view.esc(escName(data.mon)) + '"></label><button type="submit" class="primary">Save name</button></form>',
  }),
  'staff-mon': data => { selected = data.mon; requestedStation = null; go('staff'); },
  'station-staff': data => { requestedStation = data.station; go('staff'); },
  'select-staff': data => {
    selected = selected === data.mon ? null : data.mon;
    render();
    main.querySelector('.roster-mon[data-mon="' + data.mon + '"]').focus({ preventScroll: true });
  },
  'assign-slot': data => {
    if (selected) moveStaff(selected, data);
    else {
      const current = state().stations[data.station]?.slots[Number(data.slot)];
      if (current) show(view.monCard(state(), current));
      else announce('Choose a mon from the staff roster first.');
    }
  },
  rush: data => {
    if (saveCafe(rush(state(), Number(data.id)), 'rush')) {
      refreshScene();
      if (save.settings.haptics) navigator.vibrate?.(12);
    }
  },
  visitor: data => {
    const visitor = state().visitors.find(entry => entry.id === Number(data.id));
    if (visitor) show(view.visitorCard(state(), visitor));
  },
  befriend: data => change(befriend(state(), Number(data.id)), 'tap'),
  room: data => show(view.roomCard(state(), data.room)),
  'buy-room': data => {
    if (!saveCafe(buyRoom(state(), data.room), 'build')) return;
    go('cafe');
    announce(ROOMS[data.room].name + ' is open.');
  },
  upgrade: data => show(view.upgradeCard(state(), data.station)),
  'buy-upgrade': data => change(upgradeStation(state(), data.station), 'build'),
  decor: data => show(view.decorCard(state(), data.room, Number(data.slot))),
  'tutorial-decor': () => show(view.decorCard(state(), 'ground', ROOMS.ground.slots.indexOf(DECOR[C.starterDecor].slot))),
  'place-decor': data => change(placeDecor(state(), data.room, Number(data.slot), data.decor ?? null), 'place'),
  'buy-decor': data => {
    const bought = buyDecor(state(), data.decor);
    change(placeDecor(bought, data.room, Number(data.slot), data.decor), 'place');
  },
};

document.addEventListener('pointerdown', unlock, { passive: true });
document.addEventListener('keydown', unlock);
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  unlock();
  if (button.dataset.action !== 'rush') cue('tap');
  actions[button.dataset.action]?.(button.dataset);
});
document.addEventListener('input', event => {
  const { setting, dish } = event.target.dataset;
  if (setting) {
    save.settings[setting] = event.target.type === 'checkbox' ? event.target.checked : Number(event.target.value);
    setAudio(save.settings);
    document.body.classList.toggle('reduce-motion', save.settings.reducedMotion);
    persist();
  }
  if (dish) {
    saveCafe(setMenu(state(), dish, event.target.checked));
  }
});
sheet.addEventListener('submit', event => {
  if (event.target.id !== 'rename') return;
  event.preventDefault();
  const id = event.target.dataset.mon;
  change(rename(state(), id, new FormData(event.target).get('nickname')), 'place');
});

sheet.addEventListener('close', () => {
  if (sheet.open) return;
  if (sheet.dataset.kind === 'recap') collect();
  if (['menu', 'build', 'book'].includes(page)) render();
  showNewAward();
});

function step() {
  const current = state();
  if (!current || page === 'title' || document.hidden || save.away) return;
  const now = Date.now();
  if (now - current.clock > C.awayAfter * 1000) {
    returnToCafe();
    return;
  }
  const next = advance(current, now, calendarFor(current.clock, now));
  if (next === current) return;
  save.cafe = next;
  paintStatus();
  if (isNight(current) !== isNight(next)) setAudio(save.settings, true, isNight(next));
  if (next.golden !== current.golden) render();
  else if (page === 'cafe') refreshScene();
  if (sheet.open && sheet.dataset.kind === 'daily' && next.daily?.count !== current.daily?.count) {
    if (next.daily.done) show(view.dailyCard(next), 'daily');
    else {
      sheet.querySelector('#daily-count').textContent = next.daily.count + ' / ' + C.dailyCount + ' served';
      sheet.querySelector('#daily-progress').value = next.daily.count;
    }
  }
  if (sheet.open && sheet.dataset.kind === 'daily' && next.daily?.date !== current.daily?.date) show(view.dailyCard(next), 'daily');
  if (next.records.dailies !== current.records.dailies || next.daily?.date !== current.daily?.date) {
    if (next.records.dailies !== current.records.dailies) announce('Daily Special complete!');
    if (page === 'book' && !sheet.open) render();
    persist();
  }
  if (page === 'menu') {
    if (!sheet.open && menuDishes(next).length !== menuDishes(current).length) render();
    const target = main.querySelector('.pantry');
    for (const [index, kind] of ['berry', 'herb'].entries()) {
      const label = target.children[index].lastChild;
      label.textContent = ' ' + next.pantry[kind] + '/' + C.pantryMax;
    }
  }
  const joined = Object.keys(next.mons).filter(id => !current.mons[id]);
  if (joined.length) {
    cue('friend');
    announce(SPECIES[joined[0]].name + ' joined your café!');
    if (['staff', 'book'].includes(page) && !sheet.open) render();
    persist();
  } else if (next.level > current.level) {
    cue('level');
    const room = Object.values(ROOMS).find(room => room.level === next.level);
    announce('Café Level ' + next.level + (room ? ' · ' + room.name + ' unlocked!' : '!'));
    if (['build', 'menu', 'book'].includes(page) && !sheet.open) render();
    persist();
  } else if (next.records.served > current.records.served && page === 'cafe') cue('served');
  if (next.golden !== current.golden || Math.floor(next.elapsed / 10) !== Math.floor(current.elapsed / 10)) persist();
  showNewAward();
}

document.addEventListener('visibilitychange', () => {
  if (!state() || page === 'title') return;
  if (!document.hidden) returnToCafe();
  else persist();
});
window.addEventListener('pagehide', () => { if (state()) persist(); });
render();
setInterval(step, 1000);
