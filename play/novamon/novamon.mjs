import { CONFIG as C, ELECTRIC_STARTER, MOVES } from '../../carts/novamon/assets/data.mjs';
import {
  draft, equip, fightGym, finishViewer, makeMon, nameOf, newRun, nextRoute, pickStarter, rename,
  reorder, reroll, simulateBattle, statsFor,
} from '../../carts/novamon/code.js';
import { cue, setAudio, unlockAudio } from './audio.mjs?v=2';
import { defaultSave, localDate, readSave, recordBattle, recordDaily, recordDex, shareText, writeSave } from './save.mjs';
import { bindTeamDrag } from './team-drag.mjs';
import * as view from './views.mjs';

const screen = document.querySelector('#screen');
const dialog = document.querySelector('#dialog');
const notice = document.querySelector('#storage');
const homeButton = document.querySelector('#home-button');
let { save, available } = readSave();
let page = 'home';
let teamReturn = 'route';
let starterIndex = 0;
let selectedCard = null;
let targetSlot = null;
let viewer = null;
let battleTimer;
let pendingMode;
let touchStart;
const teamDrag = bindTeamDrag(screen, moveTeamMon);

function persist() {
  available = writeSave(save);
  notice.hidden = available;
}

function setRun(run) {
  save.run = run;
  recordDex(save, run);
  persist();
}

function countdown() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.ceil((midnight - now) / 60000);
  return Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm';
}

function jump(next, { scroll = true } = {}) {
  if (page === 'battle' && next !== 'battle') {
    clearTimeout(battleTimer);
    viewer = null;
  }
  const changed = page !== next;
  page = next;
  render();
  if (changed && scroll) {
    window.scrollTo(0, 0);
    const heading = screen.querySelector('h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
}

function refreshTitle() {
  const date = localDate();
  screen.innerHTML = view.title(save, date, countdown());
}

function currentRunMvp(run) {
  const totals = new Map();
  for (const battle of run.log) {
    let attacker = null;
    for (const event of simulateBattle(...battle.teams, battle.seed).events) {
      if (event.move && event.side === 0) attacker = battle.teams[0][event.mon];
      if (event.move && event.side === 1) attacker = null;
      if (event.faint === 1 && attacker) {
        const entry = totals.get(attacker.species) ?? { mon: attacker, score: 0 };
        totals.set(attacker.species, { mon: attacker, score: entry.score + 1 });
        attacker = null;
      }
    }
  }
  return [...totals.values()].sort((a, b) => b.score - a.score)[0]?.mon;
}

function render() {
  teamDrag.cancel();
  const run = save.run;
  homeButton.hidden = page === 'home';
  notice.hidden = available;
  screen.dataset.page = page;
  const track = page === 'battle' ? (viewer.gym.type === 'Champion' ? 'champion' : 'battle')
    : ['starter', 'route', 'draft', 'team', 'intro'].includes(page) ? 'route' : 'home';
  setAudio(save.settings, track);
  switch (page) {
    case 'home': refreshTitle(); break;
    case 'starter': screen.innerHTML = view.starter(run, starterIndex); break;
    case 'route': screen.innerHTML = view.route(run); break;
    case 'draft': screen.innerHTML = view.draftScreen(run, selectedCard); break;
    case 'team': screen.innerHTML = view.teamScreen(run); break;
    case 'intro': screen.innerHTML = view.intro(run); break;
    case 'battle':
      screen.innerHTML = view.battleShell(viewer.gym);
      paintArena();
      showSpeed();
      break;
    case 'victory': screen.innerHTML = view.victory(run, run.log.at(-1).unlockedElectric); break;
    case 'over': screen.innerHTML = view.runOver(run, currentRunMvp(run)); break;
    case 'dex': screen.innerHTML = view.novadex(save.novadex); break;
    case 'help': screen.innerHTML = view.help(); break;
  }
}

function openDialog(title, body) {
  dialog.innerHTML = '<header><h2 id="dialog-title">' + title + '</h2>' +
    view.button('close-dialog', '×', { className: 'circle', attributes: 'aria-label="Close"' }) +
    '</header><div class="dialog-body">' + body + '</div>';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

const openContent = ({ title, body }) => openDialog(title, body);

function settings() {
  const { music, sfx, haptics, speed, easy } = save.settings;
  const slider = (name, text, value) => '<label>' + text + '<input type="range" min="0" max="1" step=".05" data-setting="' +
    name + '" value="' + value + '"></label>';
  const toggle = (name, text, value) => '<label>' + text + '<input type="checkbox" data-setting="' + name + '"' +
    (value ? ' checked' : '') + '></label>';
  openDialog('Settings', '<div class="settings">' +
    slider('music', 'Music', music) + slider('sfx', 'Sound effects', sfx) +
    toggle('haptics', 'Haptics', haptics) + toggle('easy', 'Easy mode for Free Run', easy) +
    '<label>Battle speed<select data-setting="speed">' + [1, 2, 4].map(value =>
      '<option value="' + value + '"' + (speed === value ? ' selected' : '') + '>×' + value + '</option>').join('') +
    '</select></label></div>' + view.button('reset-confirm', 'Reset progress', { className: 'danger' }));
}

function start(mode) {
  const date = localDate();
  const current = save.run;
  const active = current && current.step !== 'over';
  if (mode === 'daily' && active && current.mode === 'daily' && current.date === date) {
    resume();
    return;
  }
  pendingMode = mode;
  if (active) {
    openDialog('Start a new run?', '<p>This ends your current run.' +
      (current.mode === 'daily' && current.step !== 'viewer' ? ' Your Daily badges so far will be recorded.' : '') +
      '</p>' + view.button('confirm-start', 'Start new run', { className: 'primary' }));
  } else {
    confirmStart();
  }
}

function confirmStart() {
  if (save.run?.mode === 'daily') recordDaily(save, save.run);
  const date = localDate();
  const mode = pendingMode === 'daily' && save.daily.date === date && save.daily.done ? 'practice' : pendingMode;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  setRun(newRun({ mode, date, seed, easy: save.settings.easy, unlocked: save.unlocks.starters }));
  if (dialog.open) dialog.close();
  starterIndex = 0;
  selectedCard = null;
  jump('starter');
}

function resume() {
  const run = save.run;
  if (!run) return;
  if (run.step === 'viewer') startViewer();
  else jump(run.step);
}

function commitDraft(choice) {
  const next = draft(save.run, choice);
  if (next === save.run) return;
  if (dialog.open) dialog.close();
  setRun(next);
  selectedCard = null;
  targetSlot = null;
  cue('deal');
  jump('route');
}

function paintArena() {
  screen.querySelector('#arena').innerHTML = view.battleArena(viewer.teams, viewer.active, viewer.hp);
}

function showSpeed() {
  for (const button of screen.querySelectorAll('[data-speed]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === save.settings.speed));
  }
}

function startViewer(replay = false, battle = null) {
  clearTimeout(battleTimer);
  const run = save.run;
  const last = run.log.at(-1);
  battle ??= simulateBattle(...last.teams, last.seed);
  viewer = {
    teams: last.teams, gym: run.gyms[last.gym], events: battle.events, replay, index: 0,
    active: [0, 0], hp: last.teams.map(team => statsFor(team[0]).hp),
  };
  jump('battle');
  scheduleEvent(3);
}

function scheduleEvent(delay = 1) {
  clearTimeout(battleTimer);
  // A turn can contain two move events. Both get a short read window.
  battleTimer = setTimeout(advanceViewer, 390 * delay / save.settings.speed);
}

function vibrate(pattern) {
  if (save.settings.haptics && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    navigator.vibrate?.(pattern);
  }
}

function hitAnimation(event) {
  const target = 1 - event.side;
  const attacker = screen.querySelector('[data-fighter="' + event.side + '"]');
  const defender = screen.querySelector('[data-fighter="' + target + '"]');
  const damage = document.createElement('b');
  damage.className = 'damage';
  if (event.typeMult > 1 || event.crit) damage.classList.add('big-hit');
  damage.textContent = '−' + event.damage;
  damage.style.setProperty('--move', view.color(MOVES[event.move].type));
  screen.querySelector('.projectile')?.remove();
  if (attacker?.parentElement) {
    const projectile = document.createElement('i');
    projectile.className = 'projectile side-' + event.side;
    projectile.style.setProperty('--move', view.color(MOVES[event.move].type));
    projectile.setAttribute('aria-hidden', 'true');
    attacker.parentElement.append(projectile);
  }
  attacker?.classList.add('attacking');
  defender?.classList.add('hit');
  defender?.append(damage);
  cue(event.crit ? 'crit' : event.typeMult > 1 ? 'strong' : 'hit');
  vibrate(event.typeMult > 1 ? 24 : 10);
}

function updateHealth() {
  for (const side of [0, 1]) {
    const panel = screen.querySelector('[data-health="' + side + '"]');
    const meter = panel.querySelector('.hp-meter');
    const hp = viewer.hp[side];
    const max = Number(meter.getAttribute('aria-valuemax'));
    meter.setAttribute('aria-valuenow', hp);
    meter.style.setProperty('--health', (100 * hp / max) + '%');
    meter.querySelector('b').textContent = hp + '/' + max;
  }
}

function advanceViewer() {
  if (page !== 'battle' || !viewer) return;
  if (dialog.open || document.hidden) {
    scheduleEvent();
    return;
  }
  const event = viewer.events[viewer.index++];
  if (!event) {
    endViewer();
    return;
  }
  if (event.enter !== undefined) {
    viewer.active[event.enter] = event.mon;
    viewer.hp[event.enter] = statsFor(viewer.teams[event.enter][event.mon]).hp;
    paintArena();
  }
  if (event.faint !== undefined) {
    viewer.hp[event.faint] = 0;
    paintArena();
    cue('faint');
    vibrate(35);
  }
  if (event.hpAfter) {
    viewer.hp = event.hpAfter;
    updateHealth();
    for (const fighter of screen.querySelectorAll('.fighter')) {
      fighter.classList.remove('attacking', 'hit');
      fighter.querySelector('.damage')?.remove();
      void fighter.offsetWidth; // Restart the attack animation on consecutive hits.
    }
    if (event.damage) hitAnimation(event);
    if (event.effects.some(effect => /Berry|Second Wind|Spiky Coat/.test(effect))) cue('item');
  }
  screen.querySelector('#battle-message').innerHTML = view.battleMessage(event, viewer.teams);
  scheduleEvent(event.winner !== undefined ? 3 : 1);
}

function endViewer() {
  if (viewer?.replay) {
    jump('over');
    return;
  }
  setRun(finishViewer(save.run));
  const won = save.run.log.at(-1).won;
  cue(won ? 'victory' : 'lose');
  if (won) vibrate([18, 60, 28]);
  jump(save.run.step);
}

async function share(text) {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Novamon Daily', text });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    openDialog('Result copied', '<pre>' + view.escape(text) + '</pre>');
  } catch {
    openDialog('Share your result', '<textarea aria-label="Daily result" readonly rows="4">' + view.escape(text) + '</textarea>');
    dialog.querySelector('textarea').select();
  }
}

function changeStarter(index) {
  starterIndex = (index + save.run.starters.length) % save.run.starters.length;
  render();
  screen.querySelector('[data-action="starter-index"][data-index="' + starterIndex + '"]').focus({ preventScroll: true });
}

function moveTeamMon(from, to) {
  const next = reorder(save.run, from, to);
  if (next === save.run) return;
  if (dialog.open) dialog.close();
  setRun(next);
  render();
  screen.querySelector('.team-grip[data-slot="' + to + '"]').focus({ preventScroll: true });
  screen.querySelector('#team-status').textContent = nameOf(next.team[to]) + ' moved to position ' + (to + 1) + '.';
}

const actions = {
  home: () => jump('home'),
  settings,
  'close-dialog': () => dialog.close(),
  'reset-confirm': () => openDialog('Reset all progress?', '<p>This erases runs, records, unlocks and settings on this device.</p>' +
    view.button('reset', 'Erase progress', { className: 'danger' })),
  reset: () => {
    save = defaultSave();
    persist();
    dialog.close();
    jump('home');
  },
  resume,
  'start-daily': () => start('daily'),
  'start-free': () => start('free'),
  'confirm-start': confirmStart,
  'starter-next': () => changeStarter(starterIndex + 1),
  'starter-prev': () => changeStarter(starterIndex - 1),
  'starter-index': data => changeStarter(Number(data.index)),
  'choose-starter': () => {
    setRun(pickStarter(save.run, starterIndex));
    cue('deal');
    jump('route');
  },
  route: () => jump('route'),
  draft: () => jump('draft'),
  'select-card': data => {
    selectedCard = Number(data.index);
    render();
    screen.querySelector('[data-action="select-card"][data-index="' + selectedCard + '"]').focus({ preventScroll: true });
  },
  take: () => {
    const card = save.run.deal[selectedCard];
    if (!card) return;
    if (card.kind === 'item' || (card.kind === 'mon' && save.run.team.length < C.maxTeam)) {
      commitDraft({ index: selectedCard });
      return;
    }
    targetSlot = null;
    openContent(view.draftTarget(save.run, card, targetSlot));
  },
  'card-target': data => {
    const card = save.run.deal[selectedCard];
    targetSlot = Number(data.slot);
    if (card.kind === 'tutor') openContent(view.draftTarget(save.run, card, targetSlot));
    else commitDraft({ index: selectedCard, slot: targetSlot });
  },
  learn: data => commitDraft({
    index: selectedCard, slot: targetSlot, move: decodeURIComponent(data.move), replace: Number(data.replace),
  }),
  reroll: () => {
    const next = reroll(save.run);
    if (next === save.run) return;
    setRun(next);
    selectedCard = null;
    cue('deal');
    render();
  },
  'skip-card': () => commitDraft({}),
  team: () => {
    teamReturn = page;
    jump('team');
  },
  'team-back': () => jump(teamReturn),
  'reorder-options': data => openContent(view.teamPositions(save.run, Number(data.slot))),
  reorder: data => moveTeamMon(Number(data.slot), Number(data.to)),
  'mon-detail': data => openContent(view.monDetail(save.run.team[data.slot], Number(data.slot))),
  items: data => openContent(view.itemPicker(save.run, Number(data.slot))),
  equip: data => {
    const slot = Number(data.slot);
    setRun(equip(save.run, slot, { fromSlot: data.from === undefined ? undefined : Number(data.from),
      itemIndex: data.item === undefined ? undefined : Number(data.item) }));
    render();
    openContent(view.monDetail(save.run.team[slot], slot));
  },
  rename: data => openDialog('Rename ' + view.escape(nameOf(save.run.team[data.slot])),
    '<form id="rename-form" data-slot="' + data.slot + '"><label>Nickname<input name="nickname" maxlength="20" value="' +
    view.escape(save.run.team[data.slot].nickname || '') + '"></label><button class="primary" type="submit">Save name</button></form>'),
  intro: () => jump('intro'),
  fight: () => {
    const { run, battle } = fightGym(save.run);
    if (!battle) return;
    const electricWasUnlocked = save.unlocks.starters.includes(ELECTRIC_STARTER);
    recordBattle(save, run);
    if (!electricWasUnlocked && save.unlocks.starters.includes(ELECTRIC_STARTER)) {
      run.log.at(-1).unlockedElectric = true;
    }
    setRun(run);
    startViewer(false, battle);
  },
  speed: data => {
    save.settings.speed = Number(data.speed);
    persist();
    showSpeed();
    scheduleEvent();
  },
  'end-viewer': endViewer,
  'next-route': () => {
    setRun(nextRoute(save.run));
    jump('route');
  },
  replay: () => startViewer(true),
  'share-run': () => share(shareText(save.run)),
  'share-today': () => share(save.daily.share),
  dex: () => jump('dex'),
  'dex-detail': data => openContent(view.monDetail(makeMon(data.species, 1), null, save.novadex[data.species].bestGym)),
  help: () => jump('help'),
};

document.addEventListener('pointerdown', unlockAudio, { passive: true });
document.addEventListener('keydown', unlockAudio);
document.addEventListener('click', event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  unlockAudio();
  cue('tap');
  actions[control.dataset.action]?.(control.dataset);
});
dialog.addEventListener('submit', event => {
  if (event.target.id !== 'rename-form') return;
  event.preventDefault();
  const slot = Number(event.target.dataset.slot);
  setRun(rename(save.run, slot, new FormData(event.target).get('nickname')));
  render();
  openContent(view.monDetail(save.run.team[slot], slot));
});
dialog.addEventListener('input', event => {
  const { setting } = event.target.dataset;
  if (!setting) return;
  save.settings[setting] = event.target.type === 'checkbox' ? event.target.checked : Number(event.target.value);
  persist();
  if (setting === 'music') setAudio(save.settings);
  if (page === 'battle') showSpeed();
});
dialog.addEventListener('close', () => {
  if (page === 'home') refreshTitle();
});

screen.addEventListener('pointerdown', event => {
  if (event.target.closest('#starter-picker') && !event.target.closest('button')) touchStart = event.clientX;
});
screen.addEventListener('pointerup', event => {
  if (page !== 'starter' || touchStart === undefined) return;
  const distance = event.clientX - touchStart;
  touchStart = undefined;
  if (Math.abs(distance) > 45) changeStarter(starterIndex + (distance < 0 ? 1 : -1));
});
screen.addEventListener('pointercancel', () => { touchStart = undefined; });

setInterval(() => {
  if (page === 'home' && !dialog.open && !screen.contains(document.activeElement)) refreshTitle();
}, 60000);
render();
