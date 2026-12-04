import {
  ASSIGNMENTS,
  assignmentMet,
  HZ,
  DURATION,
  FILM,
  RECHARGE,
  SPECIES,
  SITES,
  aim,
  animals,
  cancelAim,
  clamp,
  createDive,
  expose,
  rating,
  siteOpen,
  soundSonar,
  step,
  validNegative,
} from '../../carts/glasswater/code.js';
import { loadArt, printPhoto, view } from './render.mjs';
import { createAudio } from './audio.mjs';

const el = (id) => document.getElementById(id);
const asset = new URL('../../carts/glasswater/assets/', import.meta.url);
const storage = 'nova-mobile.glasswater.v1';
const numerals = ['I', 'II', 'III'];
const audio = createAudio();
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(storage)) || {};
} catch {}
const album = SPECIES.map((_, i) => (validNegative(saved.album?.[i], i) ? saved.album[i] : null));
const seals = SITES.map((_, index) => saved.seals?.[index] === true);
let proofUntil = -1;
let sound = saved.sound !== false,
  dive,
  paused = false,
  pointer = null,
  raf = 0,
  last = 0,
  lag = 0,
  ready = false;
el('album-tab').disabled = true;
const heldKeys = new Set();
const water = el('water'),
  brush = water.getContext('2d');
const SIZE = Math.min(800, Math.round(400 * (devicePixelRatio || 1)));
water.width = water.height = SIZE;
brush.setTransform(SIZE / 400, 0, 0, SIZE / 400, 0, 0);
function save() {
  try {
    localStorage.setItem(storage, JSON.stringify({ album, sound, seals }));
  } catch {
    el('notice').textContent = 'Your journal is available for this visit. This browser could not save it.';
  }
}
function node(tag, text, cls) {
  const out = document.createElement(tag);
  if (text !== undefined) out.textContent = text;
  if (cls) out.className = cls;
  return out;
}
function show(section) {
  for (const id of ['harbor', 'dive', 'report']) el(id).hidden = section !== id;
  document.body.classList.toggle('diving', section === 'dive');
  window.scrollTo(0, 0);
}
function count() {
  return album.filter(Boolean).length;
}
function soundLabel() {
  el('sound').textContent = sound ? 'Sound on' : 'Sound off';
  el('sound').setAttribute('aria-pressed', String(sound));
}
el('sound').onclick = () => {
  sound = !sound;
  soundLabel();
  audio.enable(sound, !el('dive').hidden && !paused ? dive.site : null);
  save();
};
function chart() {
  el('sites').replaceChildren();
  SITES.forEach((site, i) => {
    const open = siteOpen(i, album),
      b = node('button', undefined, 'site');
    const img = node('img');
    img.src = new URL(site.art + '.webp', asset);
    img.alt = '';
    img.className = 'site-thumb';
    const copy = node('span', undefined, 'site-copy');
    const found = album.slice(i * 2, i * 2 + 2).filter(Boolean).length;
    copy.append(
      node('small', numerals[i] + '  /  ' + site.depth + ' m'),
      node('strong', site.name),
      node(
        'span',
        open
          ? site.zone + ' · ' + found + '/2 species logged'
          : 'Log both species at site ' + numerals[i - 1] + ' to open',
      ),
    );
    if (open && found === 2)
      copy.append(
        node('span', (seals[i] ? '✧ Seal earned · ' : 'Assignment · ') + ASSIGNMENTS[i].name, 'seal-label'),
      );
    b.append(img, copy, node('span', open ? '→' : '◇', 'enter'));
    b.disabled = !open || !ready;
    b.onclick = () => launch(i);
    el('sites').append(b);
  });
  el('count').textContent = count() + '/6';
}
function openPlate(shot) {
  const species = SPECIES[shot.id];
  el('plate-title').textContent = species.name;
  el('plate-number').textContent =
    'Plate ' + String(shot.id + 1).padStart(2, '0') + ' / ' + SITES[shot.site].name;
  printPhoto(el('enlargement'), shot);
  el('plate-data').textContent =
    shot.score +
    '/100 · ' +
    (shot.pose ? species.pose : 'Natural study') +
    ' · ' +
    rating(shot.score) +
    '/3 stars';
  el('plate-note').textContent = species.note;
  el('plate-dialog').showModal();
}
el('close-plate').onclick = () => el('plate-dialog').close();
function print(shot, id) {
  const b = node(shot ? 'button' : 'div', undefined, 'print');
  if (shot) {
    const canvas = node('canvas');
    canvas.width = 320;
    canvas.height = 224;
    printPhoto(canvas, shot);
    b.append(canvas);
    b.onclick = () => openPlate(shot);
  } else b.append(node('div', '?', 'empty-art'));
  b.append(
    node(
      'span',
      'Plate ' +
        String(id + 1).padStart(2, '0') +
        (shot ? '  ·  ' + '★'.repeat(rating(shot.score)) : '  ·  Site ' + numerals[Math.floor(id / 2)]),
      'plate-tag',
    ),
    node('strong', shot ? SPECIES[id].name : 'Unrecorded'),
  );
  return b;
}
function tabs(journal) {
  show('harbor');
  chart();
  el('album').hidden = !journal;
  el('chart').hidden = journal;
  el('chart-tab').setAttribute('aria-pressed', String(!journal));
  el('album-tab').setAttribute('aria-pressed', String(journal));
  if (journal) {
    el('folio-count').textContent = count() + ' / 6';
    const stars = album.reduce((sum, p) => sum + (p ? rating(p.score) : 0), 0);
    const sealCount = seals.filter(Boolean).length;
    el('album-note').textContent =
      count() === 6
        ? 'Survey complete · ' +
          stars +
          '/18 stars · ' +
          sealCount +
          '/3 assignment seals. ' +
          (sealCount === 3 && stars === 18
            ? 'You have earned the Society’s gold camera.'
            : 'Revisit a site to improve a plate or earn a seal.')
        : 'Your highest-scoring photograph of each species goes here. Select a plate to inspect it.';
    el('plates').replaceChildren(...album.map((p, i) => print(p, i)));
  }
}
el('chart-tab').onclick = () => tabs(false);
el('album-tab').onclick = () => tabs(true);
function launch(site) {
  if (!ready || !siteOpen(site, album)) return;
  const seed = new Uint32Array(1);
  crypto.getRandomValues(seed);
  dive = createDive(site, seed[0]);
  paused = false;
  proofUntil = -1;
  show('dive');
  el('dive-zone').textContent = 'Dive ' + numerals[site] + '  /  ' + SITES[site].zone;
  el('dive-title').textContent = SITES[site].name;
  el('log').textContent =
    site === 2
      ? 'Call into the dark with sonar to bring the Atlas whale close.'
      : 'Photograph both species. Hold on a creature to focus, then lift.';
  audio.enable(sound, site);
  frameStart();
  el('pad').focus({ preventScroll: true });
}
function frameStart() {
  cancelAnimationFrame(raf);
  last = 0;
  lag = 0;
  render();
  raf = requestAnimationFrame(frame);
}
function frame(now) {
  if (paused || !dive || dive.done) return;
  lag += last ? Math.min(now - last, 150) : 0;
  last = now;
  while (lag >= 1000 / HZ && !dive.done) {
    const dx = Number(heldKeys.has('ArrowRight')) - Number(heldKeys.has('ArrowLeft'));
    const dy = Number(heldKeys.has('ArrowDown')) - Number(heldKeys.has('ArrowUp'));
    if (dx || dy) aim(dive, dive.x + dx * 4, dive.y + dy * 4);
    step(dive);
    lag -= 1000 / HZ;
  }
  if (dive.done) {
    finish();
    return;
  }
  render();
  raf = requestAnimationFrame(frame);
}
function update(id, value) {
  if (el(id).textContent !== value) el(id).textContent = value;
}
function render() {
  view(brush, dive);
  el('proof').hidden = dive.tick >= proofUntil;
  update('depth', Math.round(SITES[dive.site].depth * (0.72 + (0.28 * dive.tick) / DURATION)) + ' m');
  update('time', Math.ceil((DURATION - dive.tick) / HZ) + ' s');
  update('exposures', 'Film  ' + dive.film + ' / ' + FILM);
  const known = album.slice(dive.site * 2, dive.site * 2 + 2).filter(Boolean).length;
  update('finds', known + ' / 2 logged');
  update('surface', known === 2 ? 'Finish dive ↑' : 'Surface ↑');
  let message = 'Viewfinder ready';
  if (dive.held) {
    const a = animals(dive).find((a) => a.id === dive.target);
    message = !a
      ? 'Find a subject'
      : dive.focus < 0.98
        ? 'Focusing…'
        : a.pose
          ? SPECIES[a.id].pose + '  ·  shoot!'
          : 'In focus  ·  lift to shoot';
  }
  update('readout', message);
  const recharge = Math.max(0, Math.ceil((RECHARGE - dive.tick + dive.ping) / HZ));
  el('sonar').disabled = recharge > 0;
  update('sonar', recharge ? '◎  Recharging · ' + recharge + ' s' : '◎  Sonar call');
  el('cursor').style.left = dive.x / 4 + '%';
  el('cursor').style.top = dive.y / 4 + '%';
}
function clearControls() {
  pointer = null;
  heldKeys.clear();
  el('pad').classList.remove('active');
  if (dive) cancelAim(dive);
}
function finish() {
  cancelAnimationFrame(raf);
  dive.done = true;
  clearControls();
  audio.stop();
  if (el('pause-dialog').open) el('pause-dialog').close();
  show('report');
  const hits = dive.shots.filter((s) => s.id >= 0);
  const earned = assignmentMet(dive);
  if (earned && !seals[dive.site]) {
    seals[dive.site] = true;
    save();
  }
  const assignment = ASSIGNMENTS[dive.site];
  el('seal-result').textContent =
    (earned ? '✧ Seal earned · ' : 'Optional assignment · ') + assignment.name + '. ' + assignment.task;
  el('report-title').textContent =
    count() === 6 ? 'The survey is complete' : hits.length ? 'Your contact sheet' : 'Back at the surface';
  const unlocked = dive.site < 2 && siteOpen(dive.site + 1, album);
  el('report-note').textContent =
    hits.length +
    ' usable ' +
    (hits.length === 1 ? 'plate' : 'plates') +
    ' from ' +
    dive.shots.length +
    ' exposures. ' +
    (unlocked
      ? SITES[dive.site + 1].name + ' is open.'
      : count() === 6
        ? 'All six species are in your field journal.'
        : SITES[dive.site].note);
  el('contact-sheet').replaceChildren(...hits.map((s) => print(s, s.id)));
  const next = unlocked ? dive.site + 1 : dive.site;
  el('next-dive').textContent = unlocked ? 'Descend to site ' + numerals[next] : 'Dive again';
  el('next-dive').onclick = () => launch(next);
}
el('home-end').onclick = () => tabs(false);
el('journal-end').onclick = () => tabs(true);
function pauseDive() {
  if (!dive || dive.done || paused) return;
  paused = true;
  clearControls();
  cancelAnimationFrame(raf);
  audio.stop();
  el('assignment-detail').textContent =
    'Optional assignment · ' + ASSIGNMENTS[dive.site].name + '. ' + ASSIGNMENTS[dive.site].task;
  el('pause-dialog').showModal();
}
function resume() {
  if (!paused || dive.done) return;
  paused = false;
  el('pause-dialog').close();
  audio.enable(sound, dive.site);
  frameStart();
}
el('pause').onclick = pauseDive;
el('resume').onclick = resume;
el('pause-dialog').oncancel = (e) => {
  e.preventDefault();
  resume();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseDive();
});
window.addEventListener('blur', () => {
  if (!el('dive').hidden) pauseDive();
});
el('surface').onclick = finish;
el('end-now').onclick = finish;
function takeShot() {
  const shot = expose(dive);
  el('pad').classList.remove('active');
  if (!shot) return;
  const good = shot.id >= 0;
  if (good && (!album[shot.id] || album[shot.id].score < shot.score)) {
    album[shot.id] = shot;
    save();
  }
  if (good) {
    const proof = el('proof');
    printPhoto(proof.querySelector('canvas'), shot);
    proof.querySelector('span').textContent =
      'Plate ' + String(dive.shots.length).padStart(2, '0') + ' · ' + shot.score;
    proofUntil = dive.tick + 2 * HZ;
  } else proofUntil = -1;
  audio.shot(good);
  el('flash').classList.remove('shutter');
  void el('flash').offsetWidth;
  el('flash').classList.add('shutter');
  el('log').textContent = good
    ? SPECIES[shot.id].name + ' · ' + shot.score + '/100' + (shot.pose ? ' · ' + SPECIES[shot.id].pose : '')
    : 'Soft exposure. Keep the brackets on the creature until the ring fills.';
  if (dive.done) finish();
  else render();
}
function position(event, surface) {
  const box = surface.getBoundingClientRect();
  aim(dive, ((event.clientX - box.left) / box.width) * 400, ((event.clientY - box.top) / box.height) * 400);
}
for (const surface of [el('pad'), water]) {
  surface.addEventListener('pointerdown', (e) => {
    if (paused || dive.done || pointer !== null || dive.held || e.button !== 0) return;
    e.preventDefault();
    surface.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    position(e, surface);
    dive.held = true;
    el('pad').classList.add('active');
    render();
  });
  surface.addEventListener('pointermove', (e) => {
    if (pointer === e.pointerId) position(e, surface);
  });
  surface.addEventListener('pointerup', (e) => {
    if (pointer !== e.pointerId) return;
    position(e, surface);
    pointer = null;
    takeShot();
  });
  for (const event of ['lostpointercapture', 'pointercancel'])
    surface.addEventListener(event, (e) => {
      if (pointer === e.pointerId) clearControls();
    });
}
function sonar() {
  if (soundSonar(dive)) {
    audio.ping();
    el('log').textContent =
      dive.site === 2
        ? 'A low answer rises from the trench. Watch below.'
        : 'Listen for the reply. Sparkles mark a special pose.';
    render();
  }
}
el('sonar').onclick = sonar;
document.addEventListener('keydown', (e) => {
  if (el('dive').hidden || paused || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') {
    pauseDive();
    return;
  }
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    heldKeys.add(e.key);
  }
  if (e.code === 'KeyS' && !e.repeat) sonar();
  if (e.code === 'Space' && [el('pad'), water, document.body].includes(document.activeElement)) {
    e.preventDefault();
    if (!e.repeat && pointer === null) {
      dive.held = true;
      el('pad').classList.add('active');
    }
  }
});
document.addEventListener('keyup', (e) => {
  heldKeys.delete(e.key);
  if (e.code === 'Space' && dive?.held && pointer === null && !paused) {
    e.preventDefault();
    takeShot();
  }
});
soundLabel();
chart();
loadArt()
  .then(() => {
    ready = true;
    el('album-tab').disabled = false;
    chart();
  })
  .catch(() => {
    el('notice').textContent = 'The dive artwork could not load. Refresh to try again.';
  });
