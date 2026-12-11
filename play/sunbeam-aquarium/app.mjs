import {
  SPECIES,
  CREW,
  hire,
  KELP_DOCK,
  BOARD,
  pierLimit,
  request,
  ready,
  TANKS,
  DOCK,
  TILL,
  ROPE,
  DT,
  sum,
  capacity,
  basketCost,
  star,
  loadGame,
  guide,
  fishList,
  action,
  interact,
  upgrade,
  step,
} from '../../carts/sunbeam-aquarium/code.js';
import { renderer, camera, project, ground, direction } from './render.mjs';
import { scene } from './models.mjs';
const $ = (id) => document.getElementById(id),
  KEY = 'nova.sunbeam-aquarium.1';
let previous;
try {
  previous = JSON.parse(localStorage.getItem(KEY));
} catch {}
const g = loadGame(previous?.game);
let sound = previous?.sound !== false,
  active = false,
  paused = false,
  render,
  cam,
  raf = 0,
  last = 0,
  lag = 0;
let destination = null,
  stickId = null,
  joy = { x: 0, z: 0 },
  toastUntil = 0,
  audio = null;
const keys = new Set(),
  markers = new Map();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ game: g, sound }));
  } catch {}
}
function setText(id, txt) {
  if ($(id).textContent !== txt) $(id).textContent = txt;
}
function note(freq, when, length) {
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(0.035, when + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(when);
  osc.stop(when + length + 0.02);
}
function chime(kind) {
  if (!sound || !audio || audio.state !== 'running') return;
  const seq = {
    catch: [620, 830],
    stock: [420, 560, 690],
    cash: [770, 990],
    open: [400, 520, 660, 800],
    travel: [340, 510],
    star: [390, 490, 590, 780],
  }[kind];
  seq?.forEach((n, i) => note(n, audio.currentTime + i * 0.075, 0.2));
}
function unlockSound() {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
  } catch {}
}
function message(e) {
  if (!e) return;
  if (!['sale', 'crew'].includes(e.kind) || (g.zone === 'pier' && g.tick >= toastUntil)) {
    setText('toast', e.text);
    toastUntil = g.tick + 52;
  }
  chime(e.kind);
  save();
}
function resetControls() {
  keys.clear();
  joy = { x: 0, z: 0 };
  stickId = null;
  destination = null;
  $('nub').style.transform = 'translate(-50%,-50%)';
}
function go(target) {
  destination = { ...target };
}
function use(kind) {
  const e = interact(g, kind);
  if (e) {
    resetControls();
    message(e);
  }
}
function showLog() {
  if (!active || paused) return;
  paused = true;
  resetControls();
  save();
  fillLog();
  showPage(false);
  $('log').showModal();
}
function showPage(crew) {
  $('overview').hidden = crew;
  $('crew-page').hidden = !crew;
  $('overview-tab').setAttribute('aria-pressed', String(!crew));
  $('crew-tab').setAttribute('aria-pressed', String(crew));
  setText('log-title', crew ? 'Meet the pier crew' : 'Your aquarium');
  $('log').scrollTop = 0;
}
function fillCrew() {
  const c = g.crew;
  setText('funds', g.cash + ' coins');
  for (const [role, profile] of Object.entries(CREW)) {
    const button = $('hire-' + role);
    button.hidden = c[role];
    button.disabled = g.cash < profile.cost;
    setText(button.id, 'Hire ' + profile.name + ' · ' + profile.cost + ' coins');
    if (!c[role])
      setText(
        role + '-line',
        g.cash < profile.cost ? profile.cost - g.cash + ' more coins to hire' : 'Ready to join',
      );
  }
  if (c.cashier) setText('cashier-line', 'On shift · ' + c.banked + ' coins banked');
  if (c.porter) {
    const waiting = c.crates.reduce((n, crate) => n + sum(crate), 0),
      j = c.trip;
    const work = j
      ? (g.tick < j.pickup ? 'Picking up' : 'Delivering') +
        ' ' +
        j.count +
        ' ' +
        SPECIES[j.type].name.toLowerCase()
      : 'Waiting at the pier';
    setText('porter-line', work + ' · ' + waiting + ' queued · ' + c.stocked + ' stocked');
  }
  $('handoff-row').hidden = !c.porter;
  $('handoff').checked = c.autoUnload;
}
$('overview-tab').onclick = () => showPage(false);
$('crew-tab').onclick = () => showPage(true);
for (const role of Object.keys(CREW))
  $('hire-' + role).onclick = () => {
    message(hire(g, role));
    fillLog();
  };
$('handoff').onchange = () => {
  g.crew.autoUnload = $('handoff').checked;
  save();
};
function fillLog() {
  fillCrew();
  $('exhibits').replaceChildren(
    ...SPECIES.map((s, i) => {
      const row = document.createElement('div');
      row.className = 'row';
      const dot = document.createElement('i');
      dot.className = 'dot';
      dot.style.background = s.color;
      const desc = document.createElement('div'),
        title = document.createElement('strong'),
        detail = document.createElement('span');
      title.textContent = s.exhibit;
      detail.textContent = s.name + ' · ' + s.price + ' coins each';
      desc.append(title, detail);
      const info = document.createElement('b');
      info.textContent =
        i < g.exhibits
          ? g.stock[i] + ' stocked · ' + g.sold[i] + ' sold'
          : i >= 3 && !star(g)
            ? 'Sunbeam Star'
            : s.cost
              ? s.cost + ' to open'
              : 'Claim for free';
      row.append(dot, desc, info);
      return row;
    }),
  );
  const order = request(g);
  $('sail').hidden = g.zone !== 'pier' || g.exhibits < 4;
  $('field').hidden = g.exhibits < 5;
  setText('request-name', order.title);
  setText(
    'request-list',
    order.counts
      .flatMap((n, i) => (n ? [SPECIES[i].name + ' ' + Math.min(n, g.bag[i]) + '/' + n] : []))
      .join(' · '),
  );
  setText('reward', order.pay + ' coins · ' + g.orders + ' delivered');
  setText('track', g.tracking ? 'Stop tracking' : 'Track this request');
  setText(
    'star',
    star(g)
      ? g.orders
        ? '★ Sunbeam Star · Kelp Crest earned'
        : g.exhibits === 3
          ? '★ Sunbeam Star earned! Claim Holdfast Garden on East Pier for free.'
          : g.exhibits === 4
            ? '★ Sunbeam Star · Open Leopard Channel for 120 coins to unlock field requests.'
            : '★ Sunbeam Star · Deliver a field request to earn the Kelp Crest.'
      : 'Sell three of each Coral Shallows species to earn the Sunbeam Star and open East Pier.',
  );
  const cost = basketCost(g);
  $('upgrade').disabled = g.cash < cost;
  setText(
    'upgrade',
    Number.isFinite(cost) ? 'Larger basket · ' + cost + ' coins' : 'Basket fully upgraded',
  );
  setText('sound', sound ? 'Sound on' : 'Sound off');
}
function resume() {
  $('log').close();
  paused = false;
  last = 0;
  lag = 0;
}
$('book').onclick = showLog;
$('close').onclick = resume;
$('log').oncancel = (e) => {
  e.preventDefault();
  resume();
};
$('track').onclick = () => {
  g.tracking = !g.tracking;
  save();
  resume();
  if (g.tracking) go(guide(g));
};
$('west-dock').onclick = () => {
  resume();
  go({ ...DOCK, action: 'dive' });
};
$('east-dock').onclick = () => {
  resume();
  go({ ...KELP_DOCK, action: 'kelpDive' });
};
$('upgrade').onclick = () => {
  message(upgrade(g));
  fillLog();
};
$('sound').onclick = () => {
  sound = !sound;
  unlockSound();
  if (sound) chime('cash');
  save();
  fillLog();
};
$('home').onclick = () => {
  resume();
  active = false;
  cancelAnimationFrame(raf);
  save();
  $('game').hidden = true;
  $('cover').hidden = false;
  setText('start', 'Return to your aquarium →');
};
$('start').onclick = () => {
  unlockSound();
  active = true;
  paused = false;
  last = 0;
  lag = 0;
  $('cover').hidden = true;
  $('game').hidden = false;
  render ??= renderer($('scene'));
  draw();
  raf = requestAnimationFrame(frame);
  save();
};
if (previous?.game) setText('start', 'Return to your aquarium →');
$('goal').onclick = () => go(guide(g));
$('act').onclick = () => {
  const a = action(g);
  if (a === 'deliver' && !ready(g)) showLog();
  else if (a) use(a);
  else if (g.zone !== 'pier') go({ ...ROPE, action: 'surface' });
  else go(guide(g));
};
function labels() {
  if (g.zone !== 'pier') {
    const result = [{ key: 'rope', label: '↑ Surface', ...ROPE, y: 2.67, action: 'surface' }];
    for (let i = 0; i < g.exhibits; i++) {
      const fish = fishList(g).filter((f) => f.type === i);
      if (!fish.length) continue;
      const f = fish.reduce((p, n) => (n.z < p.z ? n : p));
      result.push({ ...f, key: 'school' + i, label: SPECIES[i].name, y: 1.35, action: 'fish' });
    }
    return result;
  }
  const list = [
    { key: 'dock', ...DOCK, label: '↓ Dive', y: 0.22, action: 'dive' },
    { key: 'till', ...TILL, label: g.till ? '✦ ' + g.till : 'Till', y: 2.72, action: 'till' },
  ];
  if (g.exhibits >= 4)
    list.push({ key: 'kelp', ...KELP_DOCK, label: '↓ Kelp dive', y: 0.28, action: 'kelpDive' });
  if (g.exhibits === 5)
    list.push({
      key: 'board',
      ...BOARD,
      label: ready(g) ? 'Deliver catch' : 'Field station',
      y: 1.95,
      action: 'deliver',
    });
  for (let i = 0; i < Math.min(star(g) ? 5 : 3, g.exhibits + 1); i++) {
    const open = i < g.exhibits;
    list.push({
      ...TANKS[i],
      key: 'tank' + i,
      displayZ: -3.34,
      y: open ? 2.64 : 0.64,
      label: open
        ? SPECIES[i].name + ' · ' + g.stock[i]
        : SPECIES[i].cost
          ? '＋ ' + SPECIES[i].cost + ' coins'
          : 'Claim free exhibit',
      action: open ? 'stock' : 'build',
    });
  }
  return list;
}
function draw() {
  const view = $('view');
  cam = camera(view.clientWidth, view.clientHeight, g);
  render(cam, scene(g), g.tick * DT, g.zone !== 'pier');
  const current = labels(),
    valid = new Set(current.map((m) => m.key));
  for (const [key, entry] of markers)
    if (!valid.has(key)) {
      entry.button.remove();
      markers.delete(key);
    }
  const goal = guide(g);
  for (const m of current) {
    let entry = markers.get(m.key);
    if (!entry) {
      const button = document.createElement('button');
      button.className = 'marker';
      entry = { button, m };
      button.onclick = () => go(entry.m);
      $('markers').append(button);
      markers.set(m.key, entry);
    }
    entry.m = m;
    const b = entry.button,
      p = project(cam, m.x, m.y, m.displayZ ?? m.z);
    b.hidden = p.x < 0 || p.x > cam.w || p.y < 12 || p.y > cam.h;
    b.style.left = p.x + 'px';
    b.style.top = p.y + 'px';
    if (b.textContent !== m.label) b.textContent = m.label;
    b.classList.toggle('focus', m.action === goal.action && Math.abs(m.x - goal.x) < 1.5);
  }
  const a = action(g);
  setText('cash', String(g.cash));
  setText('bag', sum(g.bag) + ' / ' + capacity(g));
  setText(
    'place',
    g.zone === 'kelp'
      ? 'Kelp Forest'
      : g.zone === 'reef'
        ? 'Coral Shallows'
        : g.x > 7.3
          ? 'East Pier'
          : 'Sunbeam Pier',
  );
  setText('task', goal.label);
  $('assignment').hidden = !g.tracking;
  if (g.tracking) {
    const order = request(g);
    const reserved = sum(order.counts.map((n, i) => Math.min(n, g.bag[i])));
    setText('assignment', order.title + ' · ' + reserved + '/' + sum(order.counts));
  }
  setText(
    'steer',
    g.zone === 'kelp' && g.focus >= 18 && g.focus < 24
      ? 'Stay still to net the seahorse'
      : 'Drag to move · tap a destination',
  );
  setText(
    'act',
    a === 'surface'
      ? 'Surface ↑'
      : a === 'deliver'
        ? ready(g)
          ? 'Deliver request'
          : 'View request'
        : a === 'kelpDive'
          ? 'Dive into kelp ↓'
          : a === 'dive'
            ? 'Dive in ↓'
            : a === 'build'
              ? 'Open exhibit'
              : g.zone !== 'pier'
                ? 'Find the buoy ↑'
                : 'Go to next stop',
  );
  if (g.tick >= toastUntil) setText('toast', '');
}
function movement() {
  let dx = Number(keys.has('ArrowRight') || keys.has('d')) - Number(keys.has('ArrowLeft') || keys.has('a'));
  let dy = Number(keys.has('ArrowDown') || keys.has('s')) - Number(keys.has('ArrowUp') || keys.has('w'));
  if (dx || dy || stickId !== null) {
    destination = null;
    return stickId !== null ? joy : direction(dx, dy);
  }
  if (!destination) return {};
  if (destination.action === 'fish') {
    const f = fishList(g).find((f) => f.i === destination.i);
    if (!f || sum(g.bag) >= capacity(g)) {
      destination = null;
      return {};
    }
    Object.assign(destination, { x: f.x, z: f.z });
  }
  dx = destination.x - g.x;
  dy = destination.z - g.z;
  const distance = Math.hypot(dx, dy);
  if (distance < (destination.action === 'fish' ? 0.68 : 0.14)) {
    const kind = destination.action;
    if (kind !== 'fish') destination = null;
    if (kind === 'deliver' && !ready(g)) showLog();
    else if (['surface', 'dive', 'kelpDive', 'build', 'deliver'].includes(kind)) use(kind);
    return {};
  }
  return { x: dx / distance, z: dy / distance };
}
function frame(now) {
  if (!active) return;
  if (!paused) {
    lag += last ? Math.min(0.15, (now - last) / 1000) : 0;
    let updated = false;
    while (lag >= DT) {
      for (const evt of step(g, movement())) message(evt);
      lag -= DT;
      updated = true;
    }
    if (updated || !last) {
      draw();
      if (g.tick % 90 === 0) save();
    }
  }
  last = now;
  raf = requestAnimationFrame(frame);
}
$('scene').onpointerup = (e) => {
  if (!cam || paused) return;
  const rect = $('scene').getBoundingClientRect();
  const x = e.clientX - rect.left,
    y = e.clientY - rect.top;
  const targets = g.zone !== 'pier' ? fishList(g).map((f) => ({ ...f, action: 'fish', radius: 0.72 })) : [];
  for (const m of labels()) {
    if (m.action !== 'fish')
      targets.push({ ...m, radius: m.action === 'stock' ? 1.45 : 1.0, y: m.y * 0.52 });
  }
  let nearest = null,
    best = Infinity;
  for (const m of targets) {
    const p = project(cam, m.x, m.y, m.displayZ ?? m.z);
    const distance = Math.hypot(x - p.x, (y - p.y) * 1.25) / cam.scale;
    if (distance < m.radius && distance < best) {
      best = distance;
      nearest = m;
    }
  }
  if (nearest) {
    go(nearest);
    return;
  }
  const pos = ground(cam, x, y);
  // A tap beyond the edge should still end at the nearest walkable point.
  const reef = g.zone !== 'pier';
  go({
    x: Math.max(reef ? -7.3 : -7, Math.min(reef ? 7.3 : pierLimit(g), pos.x)),
    z: Math.max(reef ? -7.7 : -1.45, Math.min(reef ? 4.5 : 3.2, pos.z)),
  });
};
function moveStick(e) {
  const r = $('stick').getBoundingClientRect(),
    x = (e.clientX - r.x - r.width / 2) / (r.width * 0.42),
    z = (e.clientY - r.y - r.height / 2) / (r.height * 0.42);
  const n = Math.max(1, Math.hypot(x, z));
  joy = direction(x / n, z / n);
  $('nub').style.transform =
    'translate(calc(-50% + ' + (x / n) * 19 + 'px),calc(-50% + ' + (z / n) * 19 + 'px))';
}
$('stick').onpointerdown = (e) => {
  if (stickId !== null) return;
  stickId = e.pointerId;
  $('stick').setPointerCapture(stickId);
  moveStick(e);
};
$('stick').onpointermove = (e) => {
  if (e.pointerId === stickId) moveStick(e);
};
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
  $('stick').addEventListener(k, (e) => {
    if (e.pointerId === stickId) resetControls();
  });
const moveKeys = ['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'w', 'a', 's', 'd'];
window.addEventListener('keydown', (e) => {
  if (!active || paused) return;
  if (moveKeys.includes(e.key)) {
    e.preventDefault();
    keys.add(e.key);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    showLog();
  } else if (e.code === 'Space' && !e.repeat && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    $('act').click();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key));
window.addEventListener('blur', () => {
  if (active) showLog();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active) showLog();
});
window.addEventListener('pagehide', () => {
  if (active) save();
});
