import { CONFIG as C, SPECIES, STATIONS, ROOMS, DECOR } from '../../carts/novamon-cafe/assets/data.mjs';
import {
  newCafe, advance, resumeClock, assign, rest, rename, rush, buyRoom, upgradeStation,
  buyDecor, placeDecor, setMenu, befriend,
} from '../../carts/novamon-cafe/code.js';
import { cue, setAudio, unlock } from './audio.mjs?v=1';
import { defaultSave, load, store } from './save.mjs';
import { bindStaffDrag } from './staff-drag.mjs';
import * as view from './views.mjs?v=2';

const main = document.querySelector('#main');
const sheet = document.querySelector('#sheet');
const nav = document.querySelector('#nav');
const account = document.querySelector('#account');
const level = document.querySelector('#level');
const xp = document.querySelector('#xp');
const coins = document.querySelector('#coins');
const note = document.querySelector('#storage-note');
const toast = document.querySelector('#announcement');
const display = new WeakMap();
let { save, available } = load();
let page = 'title';
let selected = null;
let requestedStation = null;
let toastTimer;
const cancelStaffDrag = bindStaffDrag(main, moveStaff);

function persist() {
  available = store(save);
  note.hidden = available;
}

function state() {
  return save.cafe;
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
  level.textContent = 'Café Level ' + cafe.level;
  xp.max = ceiling ? ceiling - floor : 1;
  xp.value = ceiling ? cafe.xp - floor : 1;
  xp.setAttribute('aria-valuetext', ceiling ? cafe.xp + ' of ' + ceiling + ' experience' : 'Level 4');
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
  }
  paintStatus();
  for (const button of nav.querySelectorAll('button')) {
    if (button.dataset.action === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  document.body.classList.toggle('reduce-motion', save.settings.reducedMotion);
  setAudio(save.settings, page !== 'title');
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

function show({ title, body }) {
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

const actions = {
  start: () => go('starter'),
  title: () => { if (state()) persist(); go('title'); },
  continue: () => {
    save.cafe = resumeClock(state(), Date.now());
    go('cafe');
  },
  choose: data => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    save.cafe = newCafe({ seed, now: Date.now(), starter: data.mon });
    persist();
    go('cafe');
  },
  cafe: () => go('cafe'),
  staff: () => { requestedStation = null; go('staff'); },
  build: () => go('build'),
  menu: () => go('menu'),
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
    persist();
    go('title');
  },
  mon: data => show(view.monCard(state(), data.mon)),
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

function step() {
  const current = state();
  if (!current || page === 'title' || document.hidden) return;
  const next = advance(current, Date.now());
  if (next === current) return;
  save.cafe = next;
  paintStatus();
  if (page === 'cafe') refreshScene();
  if (page === 'menu') {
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
    if (page === 'staff' && !sheet.open) render();
    persist();
  } else if (next.level > current.level) {
    cue('level');
    announce('Café Level ' + next.level + ' · ' + Object.values(ROOMS).find(room => room.level === next.level).name + ' unlocked!');
    if (['build', 'menu'].includes(page) && !sheet.open) render();
    persist();
  } else if (next.records.served > current.records.served && page === 'cafe') cue('served');
  if (Math.floor(next.elapsed / 10) !== Math.floor(current.elapsed / 10)) persist();
}

document.addEventListener('visibilitychange', () => {
  if (!state() || page === 'title') return;
  if (!document.hidden) save.cafe = resumeClock(state(), Date.now());
  persist();
});
window.addEventListener('pagehide', () => { if (state()) persist(); });
render();
setInterval(step, 1000);
