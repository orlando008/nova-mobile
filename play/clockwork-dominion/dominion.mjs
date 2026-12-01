import { createDominion } from '../../carts/clockwork-dominion/code.js';
import { createAudio } from './audio.mjs?v=3';

const assets = new URL('../../carts/clockwork-dominion/assets/', import.meta.url);
const saveKey = 'nova-mobile.clockwork-dominion.v1';
const get = id => document.getElementById(id);
const views = ['title', 'play', 'cinematic', 'choice', 'ending'];
const paneNames = { BANCA: 'Banca', INVENT: 'Invent' };
const labelFor = tab => paneNames[tab] ?? tab[0] + tab.slice(1).toLowerCase();
const numerals = ['I', 'II', 'III'];
const sceneTitles = {
  opening: 'Rotella', rest: 'Paulo’s watch', town: 'The bells of Rotella',
  launch: 'The Great Launch', orrery: 'The Orrery turns', dominion: 'Dominion', stop: 'Rest',
};
const sceneTracks = {
  opening: 'title', rest: 'lullaby', town: 'lullaby', launch: 'world',
  orrery: 'stars', dominion: 'dominion', stop: 'rest',
};
const instructions = [
  'Tap or hold Make a cog. The town buys cogs from your stock while the workshop is open.',
  'Open Helpers to buy a tinker who makes cogs for you. Buy brass before your supply runs out.',
  'Raise the shop sign to attract buyers. Raising the price per cog earns more on each sale and slows demand.',
  'As Marco learns, open Mind and Invent. Escapements produce insight and barrels increase its capacity. Inventions reveal more of the story.',
  'Open Menu to pause, change sound settings, or return to the title. Your progress saves automatically in this browser.',
];

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

function button(text, action, className) {
  const element = node('button', className, text);
  element.type = 'button';
  element.dataset.do = action;
  return element;
}

function text(element, value = '') {
  if (element.textContent !== value) element.textContent = value;
}

async function readAsset(file) {
  const response = await fetch(new URL(file, assets));
  if (!response.ok) throw new Error('Could not load ' + file);
  return response.json();
}

function readSave() {
  try {
    return JSON.parse(localStorage.getItem(saveKey) ?? 'null');
  } catch {
    return null;
  }
}

function gameTime(seconds) {
  const total = Math.floor(seconds);
  const padded = number => String(number).padStart(2, '0');
  return `${Math.floor(total / 3600)}:${padded(Math.floor(total / 60) % 60)}:${padded(total % 60)}`;
}

async function main() {
  const book = await readAsset('book.json');
  const saved = readSave();
  const game = createDominion(book, saved?.game);
  const settings = {
    music: saved?.settings?.music !== false,
    effects: saved?.settings?.effects !== false,
    autoScenes: saved?.settings?.autoScenes !== false,
  };
  const audio = createAudio();
  let scoreRequest;
  let mode = '';
  let onTitle = true;
  let tab = '';
  let renderedAct = 0;
  let tabsKey = '';
  let rowsKey = '';
  let sceneKey = '';
  let sceneTimeout = 0;
  let hintTimeout = 0;
  let held = null;
  let repeated = null;
  let lastFrame = performance.now();
  let lastSave = lastFrame;
  let remainder = 0;
  let rowNodes = [];
  const sheet = get('sheet');

  function save() {
    try {
      localStorage.setItem(saveKey, JSON.stringify({ game: game.snapshot(), settings }));
      get('storage-notice').hidden = true;
    } catch {
      get('storage-notice').hidden = false;
    }
  }

  function notify(message = '') {
    clearTimeout(hintTimeout);
    text(get('hint'), message);
    if (message) hintTimeout = setTimeout(() => text(get('hint')), 4300);
  }

  function syncAudio() {
    const state = game.examine();
    const shot = game.lookAtScene();
    const track = document.hidden ? null : onTitle ? 'title' : shot ? sceneTracks[shot.name]
      : mode === 'ending' ? (state.ending === 1 ? 'dominion' : 'rest')
      : mode === 'choice' ? 'lullaby'
      : ['shop', 'world', state.rust ? 'rust' : 'stars'][state.act - 1];
    audio.track(track);
  }

  function effects() {
    const signals = game.feedback();
    const cue = ['act', 'invent', 'solve', 'wrong', 'rust', 'place', 'mile', 'cog', 'wind', 'moth', 'buy', 'no']
      .find(name => signals.includes(name));
    if (cue) audio.cue(cue);
    if (signals.includes('mile')) {
      const latest = game.gains().at(-1);
      if (latest) notify(latest.name);
    }
  }

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    document.body.dataset.mode = mode;
    get('dock').hidden = mode !== 'play';
    for (const id of views) get(id).hidden = id !== mode;
    window.scrollTo(0, 0);
  }

  function rowContent(row) {
    const root = node('div', 'action-row');
    const description = node('span');
    const name = node('span', 'row-name');
    const help = node('span', 'row-help');
    const value = node('span', 'row-value');
    description.append(name, help);
    let control;
    if (row.stepper) {
      const stepper = node('div', 'stepper');
      for (const [direction, symbol, verb] of [[-1, '−', 'Decrease'], [1, '+', 'Increase']]) {
        const step = button(symbol, 'adjust');
        step.dataset.direction = direction;
        step.dataset.row = row.key;
        step.dataset.hold = '';
        step.setAttribute('aria-label', `${verb} ${row.label}`);
        stepper.append(step);
        if (direction === -1) stepper.append(value);
      }
      control = node('div', 'step-row');
      control.append(description, stepper);
    } else if (row.action) {
      control = button('', 'press', 'tap-row');
      control.dataset.row = row.key;
      control.append(description, value);
    } else {
      control = node('div', 'static-row');
      control.append(description, value);
    }
    root.append(control);
    return { root, name, help, value, control };
  }

  function renderPlay(state) {
    if (state.act !== renderedAct) {
      renderedAct = state.act;
      tab = '';
      get('hero').dataset.view = ['night', 'world', 'orrery'][state.act - 1];
    }
    text(get('act'), `Act ${numerals[state.act - 1]}${state.cycle ? ' · Cycle ' + (state.cycle + 1) : ''}`);
    text(get('act-name'), state.name);
    text(get('made'), state.cogsMade);
    text(get('resource-label'), state.secondary);
    text(get('resource'), state.primary);
    text(get('hand-label'), state.hand);
    text(get('hand-detail'), state.handHelp + ' · Hold to repeat');

    const tabs = game.tabs();
    if (!tabs.includes(tab)) tab = tabs[0];
    const joined = tabs.join('|');
    if (joined !== tabsKey) {
      tabsKey = joined;
      get('tabs').replaceChildren(...tabs.map(name => {
        const item = button(labelFor(name), 'tab');
        item.dataset.tab = name;
        return item;
      }));
    }
    for (const item of get('tabs').children) item.setAttribute('aria-current', String(item.dataset.tab === tab));
    const panel = game.panel(tab);
    text(get('tab-name'), labelFor(tab));
    const metricList = get('metrics');
    if (metricList.children.length !== panel.info.length) {
      metricList.replaceChildren(...panel.info.map(value => node('li', null, value)));
    } else {
      panel.info.forEach((value, i) => text(metricList.children[i], value));
    }
    const key = JSON.stringify([tab, ...panel.rows.map(item => item.key)]);
    if (key !== rowsKey) {
      const focus = document.activeElement;
      const refocus = get('rows').contains(focus) ? [focus.dataset.row, focus.dataset.direction] : null;
      rowsKey = key;
      rowNodes = panel.rows.map(rowContent);
      get('rows').replaceChildren(...rowNodes.map(item => item.root));
      if (refocus) {
        const equivalent = [...get('rows').querySelectorAll('button')]
          .find(item => item.dataset.row === refocus[0] && item.dataset.direction === refocus[1]);
        (equivalent ?? get('hand')).focus({ preventScroll: true });
      }
    }
    panel.rows.forEach((row, index) => {
      const { control, name, help, value } = rowNodes[index];
      text(name, row.label);
      text(help, row.help);
      text(value, row.value);
      if (row.action) control.setAttribute('aria-disabled', String(!row.enabled));
      if (!row.action && !row.stepper) control.dataset.warning = String(!row.enabled);
    });
    text(get('latest'), game.history().at(-1));
  }

  function scheduleScene() {
    clearTimeout(sceneTimeout);
    if (mode !== 'cinematic' || sheet.open || document.hidden || !settings.autoScenes) return;
    const shot = game.lookAtScene();
    if (!shot) return;
    sceneTimeout = setTimeout(() => advanceScene(), 1000 * Math.max(shot.seconds, 1.7 + shot.caption.length / 23));
  }

  function render() {
    const state = game.examine();
    const shot = game.lookAtScene();
    if (onTitle || !state) {
      setMode('title');
      get('resume').hidden = !state;
      text(get('resume'), state?.act === 5 ? 'See the ending' : 'Continue story');
      get('start').className = state ? 'quiet' : 'primary';
      get('cycles').hidden = !game.completed().cycles;
      text(get('cycles'), `Start cycle ${game.completed().cycles + 1}`);
    } else if (shot) {
      setMode('cinematic');
      const key = shot.name + ':' + shot.shot;
      if (key !== sceneKey) {
        sceneKey = key;
        text(get('chapter'), sceneTitles[shot.name]);
        text(get('caption'), shot.caption);
        const art = get('shot-art');
        art.dataset.view = shot.view;
        art.dataset.effect = shot.effects.join(' ');
        text(get('next-shot'), shot.shot === shot.count - 1 ? 'Continue' : 'Next');
        scheduleScene();
      }
    } else if (state.act === 4) {
      sceneKey = '';
      setMode('choice');
    } else if (state.act === 5) {
      sceneKey = '';
      setMode('ending');
      text(get('ending-name'), state.ending === 1 ? 'The Dominion ending' : 'The Rest ending');
      text(get('ending-line'), game.history().at(-1));
      text(get('ending-next'), `Start cycle ${game.completed().cycles + 1}`);
    } else {
      sceneKey = '';
      setMode('play');
      renderPlay(state);
    }
    syncAudio();
  }

  function start(gift = null) {
    if (sheet.open) sheet.close();
    tab = '';
    sceneKey = '';
    onTitle = false;
    game.start(crypto.getRandomValues(new Uint32Array(1))[0], gift);
    notify();
    save();
    render();
  }

  function title() {
    if (sheet.open) sheet.close();
    onTitle = true;
    sceneKey = '';
    clearTimeout(sceneTimeout);
    save();
    render();
  }

  function advanceScene(skip = false) {
    game.advanceScene(skip);
    save();
    render();
  }

  function openSheet(heading, ...content) {
    text(get('sheet-title'), heading);
    get('sheet-body').replaceChildren(...content);
    sheet.scrollTop = 0;
    if (!sheet.open) sheet.showModal();
    clearTimeout(sceneTimeout);
  }

  function stack(...children) {
    const group = node('div', 'stack');
    group.append(...children);
    return group;
  }

  function menu() {
    save();
    openSheet(mode === 'title' ? 'Menu' : 'Paused', stack(
      ...(mode === 'title' ? [] : [button('Resume', 'close', 'primary')]),
      ...(game.examine() ? [button('Marco’s journal', 'journal')] : []),
      button('Milestones', 'milestones'), button('How to play', 'instructions'), button('Settings', 'settings'),
      ...(mode === 'title' ? [] : [button('Save and return to title', 'title')]),
    ));
  }

  function journal() {
    const entries = game.history();
    openSheet('Marco’s journal', ...(entries.length
      ? entries.reverse().map(entry => node('p', 'journal-entry', entry))
      : [node('p', null, 'The story hasn’t begun yet.')]));
  }

  function record(name, value) {
    const line = node('div', 'record');
    line.append(node('span', null, name), node('strong', null, value));
    return line;
  }

  function milestones() {
    const state = game.examine();
    const total = game.completed();
    const gained = game.gains();
    const headings = [];
    if (state) headings.push(record('Story time', gameTime(state.time)),
      ...gained.map(entry => record(entry.name, gameTime(entry.seconds))));
    if (total.cycles) headings.push(record('Cycles told', total.cycles),
      record('Endings seen', ['None', 'Dominion', 'Rest', 'Both'][total.endings & 3]),
      ...total.best.filter(entry => entry.seconds !== null)
        .map(entry => record('Best · ' + entry.name, gameTime(entry.seconds))));
    openSheet('Milestones', ...(headings.length ? headings : [node('p', null, 'Make your first cog to earn a milestone.')]));
  }

  function gifts() {
    const rule = game.cycleRule();
    if (!rule) return;
    const state = game.examine();
    const choices = game.gifts().map(gift => {
      const item = button('', 'gift', 'gift');
      item.dataset.gift = gift.id;
      item.append(node('strong', null, gift.name), node('small', null, gift.hint));
      return item;
    });
    openSheet(`Cycle ${game.completed().cycles + 1}`, stack(
      node('p', null, `${rule.name} · ${rule.hint}`),
      node('p', null, `Helpers and machines work ${rule.boost}% faster. Choose one invention to begin with.`),
      ...(state && state.act < 5 ? [node('p', null, 'Choosing a gift replaces your current story.')] : []),
      ...choices,
    ));
  }

  function controls() {
    const options = [['music', 'Music'], ['effects', 'Sound effects'], ['autoScenes', 'Advance story scenes automatically']];
    const items = options.map(([key, title]) => {
      const label = node('label', null, title);
      const input = node('input');
      input.type = 'checkbox';
      input.checked = settings[key];
      input.dataset.setting = key;
      label.append(input);
      return label;
    });
    openSheet('Settings', ...items);
  }

  function applyAction(action, dataset) {
    const before = game.examine()?.act;
    const result = action === 'hand' ? game.hand() : game.press(tab, dataset.row, Number(dataset.direction));
    if (result.why && !result.ok) notify(result.why);
    else if (result.ok) notify();
    effects();
    if (result.ok && (action !== 'hand' || game.examine()?.act !== before)) save();
    render();
  }

  function choose(ending) {
    if (!game.choose(ending)) return;
    save();
    render();
  }

  const actions = {
    menu, journal, milestones, gifts, title,
    close: () => sheet.close(),
    resume: () => { onTitle = false; sceneKey = ''; render(); },
    new: () => {
      const state = game.examine();
      if (state && state.act < 5) {
        openSheet('Begin a new story?', stack(node('p', null, 'This replaces your current run.'),
          button('Begin new story', 'restart', 'primary'), button('Cancel', 'close')));
      } else start();
    },
    restart: () => start(),
    gift: data => start(Number(data.gift)),
    instructions: () => {
      const list = node('ol');
      list.append(...instructions.map(line => node('li', null, line)));
      openSheet('How to play', list);
    },
    settings: controls,
    tab: data => { tab = data.tab; notify(); render(); },
    next: () => advanceScene(),
    skip: () => advanceScene(true),
    'end-dominion': () => choose(0),
    'end-rest': () => choose(1),
    press: data => applyAction('press', data),
    adjust: data => applyAction('adjust', data),
    hand: data => applyAction('hand', data),
  };

  function stopHolding(event) {
    if (!held || (event?.pointerId != null && held.id !== event.pointerId)) return;
    clearTimeout(held.timer);
    held = null;
  }

  document.addEventListener('pointerdown', event => {
    const control = event.target.closest('button[data-hold]');
    if (!control || !event.isPrimary || event.button !== 0) return;
    repeated = null;
    stopHolding();
    const { do: action, ...data } = control.dataset;
    const press = () => {
      if (!held || !control.isConnected || mode !== 'play' || sheet.open) { stopHolding(); return; }
      repeated = control;
      actions[action](data);
      if (held) held.timer = setTimeout(press, action === 'hand' ? 250 : 135);
    };
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(press, 360) };
  });
  document.addEventListener('pointermove', event => {
    if (held?.id === event.pointerId && Math.hypot(event.clientX - held.x, event.clientY - held.y) > 12) stopHolding(event);
  });
  document.addEventListener('pointerup', stopHolding);
  document.addEventListener('pointercancel', stopHolding);
  window.addEventListener('blur', () => stopHolding());

  function loadScores() {
    scoreRequest ??= readAsset('scores.json').then(scores => audio.setScores(scores)).catch(error => {
      console.warn('Could not load the Clockwork Dominion score.', error);
      // A transient failure can be retried by the next interaction.
      scoreRequest = null;
    });
  }

  document.addEventListener('click', event => {
    if (event.isTrusted) {
      audio.unlock();
      loadScores();
    }
    const control = event.target.closest('button[data-do]');
    if (!control) return;
    if (event.detail && repeated === control) { repeated = null; return; }
    actions[control.dataset.do]?.(control.dataset);
  });
  sheet.addEventListener('change', event => {
    const key = event.target.dataset.setting;
    if (!Object.hasOwn(settings, key)) return;
    settings[key] = event.target.checked;
    audio.configure(settings);
    save();
  });
  sheet.addEventListener('close', () => {
    lastFrame = performance.now();
    scheduleScene();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopHolding(); save(); }
    lastFrame = performance.now();
    syncAudio();
    scheduleScene();
  });
  window.addEventListener('pagehide', save);

  audio.configure(settings);
  loadScores();

  get('loading').hidden = true;
  render();
  setInterval(() => {
    const now = performance.now();
    if (mode === 'play' && !sheet.open && !document.hidden) {
      remainder += Math.min(1000, now - lastFrame);
      while (remainder >= 100) {
        remainder -= 100;
        game.tick();
      }
      effects();
      render();
      if (now - lastSave >= 10000) { lastSave = now; save(); }
    }
    lastFrame = now;
  }, 125);
}

main().catch(error => {
  console.error(error);
  text(get('loading'), 'The workshop couldn’t open. Reload to try again.');
});
