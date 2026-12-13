import { soundtrack } from './score.mjs';
import {
  crew,
  localDay,
  dailyCourse,
  dailyPrize,
  trials,
  challengeRun,
  progressText,
  awardChallenge,
  airtime,
  chainWindow,
  signatures,
  create,
  tick,
  act,
  unlock,
  legends,
  skinCost,
  buySkin,
  upgrades,
  prices,
  buyUpgrade,
  equip,
  earnings,
  worlds,
  dangerZone,
  period,
  tour,
  legendaryTour,
  tourOpen,
  tourRun,
  bosses,
  awardTour,
  reward,
  missionSet,
} from '../../carts/bit-overdrive/code.js';
import { draw } from './track.mjs';
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector('canvas'),
  ctx = canvas.getContext('2d'),
  dialog = document.querySelector('dialog');
const img = (name) => {
  const i = new Image();
  i.src = '../../carts/bit-overdrive/assets/' + name + '.webp';
  return i;
};
let props,
  flips,
  activeSheet,
  activeName,
  loading = false;
const trophyArt = img('boss5'),
  swarm = img('swarm');
const cast = bosses.map((_, i) => img(i === dangerZone ? 'inferno' : 'boss' + i));
const sky = [img('sea'), ...Array.from({ length: worlds.length - 1 }, (_, i) => img('world' + i))],
  sprites = crew.map((_, i) => img('runner' + i));
const portraits = crew.map((_, i) => img('skin' + i));

function wearing(i) {
  return save.skins.includes(i) && save.wearing[i];
}
let save = {
    skins: [],
    crowns: [],
    crowned: [],
    daily: null,
    wearing: [],
    music: true,
    records: [],
    legendaryRecords: [],
    home: 0,
    missions: { values: [0, 0, 0], round: 0 },
    bank: 0,
    levels: upgrades.map(() => 0),
    best: 0,
    bestStyle: 0,
    owned: [0],
    id: 0,
    sound: true,
  },
  g,
  id,
  audio,
  last,
  elapsed = 0,
  gesture,
  tap = -500,
  paused = false;
const key = 'nova.bit-overdrive.v1';
try {
  Object.assign(save, JSON.parse(localStorage.getItem(key)));
} catch {}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(save));
  } catch {
    $('best').textContent = 'Storage unavailable';
  }
}
let stopScore;
function audioReady() {
  if (!window.AudioContext || (!save.music && !save.sound)) return false;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended' || audio.state === 'interrupted') audio.resume().catch(() => {});
    return audio.state !== 'closed';
  } catch {
    return false;
  }
}
function musicFor(world) {
  stopScore?.();
  stopScore = null;
  if (world == null || !save.music || !audioReady()) return;
  stopScore = soundtrack(audio, world);
}
// Short attacks and releases keep rapid pickups and chained moves click-free.
function tone(hz, d = 0.12, to = hz, delay = 0, wave = 'sine', gain = 0.042) {
  if (!save.sound || !audioReady()) return;
  const t = audio.currentTime + delay,
    o = audio.createOscillator(),
    v = audio.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(hz, t);
  o.frequency.exponentialRampToValueAtTime(to, t + d);
  v.gain.setValueAtTime(0.00001, t);
  v.gain.linearRampToValueAtTime(gain, t + 0.006);
  v.gain.exponentialRampToValueAtTime(0.00001, t + d);
  o.connect(v).connect(audio.destination);
  o.start(t);
  o.stop(t + d + 0.01);
}
function chime(notes, spacing = 0.065) {
  notes.forEach((hz, i) => tone(hz, 0.26, hz, i * spacing, 'triangle', 0.046));
}
function whoosh(high, low, d) {
  if (!save.sound || !audioReady()) return;
  const n = audio.createBuffer(1, Math.ceil(d * audio.sampleRate), audio.sampleRate);
  const data = n.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length);
  const src = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    gain = audio.createGain();
  src.buffer = n;
  filter.type = 'bandpass';
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(high, audio.currentTime);
  filter.frequency.exponentialRampToValueAtTime(low, audio.currentTime + d);
  gain.gain.value = 0.085;
  src.connect(filter).connect(gain).connect(audio.destination);
  src.start();
}
function select(i) {
  id = (i + 4) % 4;
  const [name, cost, ability, color] = crew[id],
    owned = save.owned.includes(id);
  $('name').textContent = wearing(id) ? legends[id][0] : name;
  $('home').style.setProperty('--runner', wearing(id) ? legends[id][2] : color);
  $('hero').src = (wearing(id) ? portraits : sprites)[id].src;
  $('skill').textContent = ability;
  if (!owned) $('skill').textContent = ability + ' · ◆ ' + cost.toLocaleString();
  $('world').textContent = worlds[save.home] + '  ▾';
  $('tour').textContent = '★ World Tour';
  document.querySelector('main').style.backgroundImage = 'url("' + sky[save.home].src + '")';
  $('music').textContent = save.music ? 'Music on' : 'Music off';
  $('best').textContent = 'BEST ' + save.best + ' M  ·  ' + save.bestStyle.toLocaleString() + ' PTS';
  $('bank').textContent = '◆ ' + save.bank.toLocaleString();
  $('play').textContent = owned ? 'Run with ' + name + '  ›' : 'Unlock  ◆ ' + cost.toLocaleString();
  $('trial').hidden = owned;
  $('play').disabled = !owned && save.bank < cost;
  if ($('play').disabled) $('play').textContent = 'Need ◆ ' + (cost - save.bank).toLocaleString() + ' more';
  $('sound').textContent = save.sound ? 'SFX on' : 'SFX off';
  Array.from($('crew').children).forEach((b, j) => b.setAttribute('aria-pressed', j === id));
}
crew.forEach(([name], i) => {
  const b = document.createElement('button');
  b.append((wearing(i) ? portraits : sprites)[i].cloneNode());
  b.setAttribute('aria-label', name);
  b.onclick = () => select(i);
  $('crew').append(b);
});
select(save.id);
$('prev').onclick = () => select(id - 1);
$('next').onclick = () => select(id + 1);
$('sound').onclick = () => {
  save.sound = !save.sound;
  tone(660);
  select(id);
  persist();
};
$('music').onclick = () => {
  save.music = !save.music;
  persist();
  select(id);
};
function goals() {
  const progress = save.missions;
  for (const [i, [label, target, amount]] of missionSet(progress.round).entries()) {
    const val = progress.values[i];
    const row = document.createElement('div');
    row.className = 'mission';
    row.textContent = label + '  ' + val + ' / ' + target;
    const chip = document.createElement('span');
    chip.textContent = val === target ? '✓ Paid' : '◆ ' + amount;
    const bar = document.createElement('progress');
    bar.max = target;
    bar.value = val;
    row.append(chip, bar);
    $('details').append(row);
  }
}
$('missions').onclick = () => {
  panel(
    'Missions',
    'Set ' + (save.missions.round + 1) + ' · Earn tokens across runs. Complete all three for a fresh set.',
    'Got it',
    menu,
  );
  goals();
};
$('world').onclick = () => {
  panel('Start world', 'Choose where to begin. Worlds change every 360 m.', 'Back', menu);
  worlds.forEach((name, i) => {
    const b = document.createElement('button');
    b.className = 'destination';
    b.setAttribute('aria-pressed', i === save.home);
    b.textContent = (i === save.home ? '✓  ' : '') + name;
    b.style.backgroundImage = 'linear-gradient(#06081d55,#06081dbb),url("' + sky[i].src + '")';
    b.onclick = () => {
      save.home = i;
      persist();
      menu();
    };
    $('details').append(b);
  });
};
const seconds = (t) => (t / 60).toFixed(2) + ' s';
const medals = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
function challengeHub() {
  if (g) menu();
  const daily = dailyCourse(localDay());
  panel(
    'Challenges',
    'Finish 360 m and meet the goal. The daily sprint resets at local midnight.',
    'Runner select',
    menu,
  );
  function card(course, i, stamp) {
    const b = document.createElement('button');
    b.className = 'challenge';
    b.style.backgroundImage =
      'linear-gradient(95deg,#0b1136fa 10%,#091638a8),url("' + sky[course.home].src + '")';
    const text = document.createElement('div'),
      name = document.createElement('strong'),
      small = document.createElement('div');
    const isDay = course.day != null;
    name.textContent = isDay ? 'Daily · ' + worlds[course.home] : crew[i][0] + ' · ' + course.name;
    small.textContent = stamp
      ? '✓ ' + seconds(stamp) + ' · ' + (isDay ? 'Paid' : course.crown)
      : course.label + ' × ' + course.target + '  ·  ' + (isDay ? '◆ ' + dailyPrize : course.crown);
    text.append(name, small);
    if (!save.owned.includes(i)) text.append('Free practice');
    b.append((wearing(i) ? portraits : sprites)[i].cloneNode(), text);
    b.onclick = () => {
      select(i);
      challengeBrief(isDay ? dailyCourse(localDay()) : course);
    };
    $('details').append(b);
  }
  card(daily, id, save.daily?.day === daily.day ? save.daily.time : 0);
  const heading = document.createElement('div');
  heading.className = 'legendHeading';
  heading.textContent = 'LEGENDARY  ·  ' + save.crowns.filter(Boolean).length + ' / 4 CROWNS';
  $('details').append(heading);
  trials.forEach((c, i) => card(c, i, save.crowns[i]));
}
function challengeBrief(c) {
  const daily = c.day != null,
    locked = !save.owned.includes(id);
  const done = daily ? save.daily?.day === c.day : !!save.crowns[id];
  const prize = daily ? '◆ ' + dailyPrize : c.crown;
  panel(
    c.name,
    crew[id][0] +
      '  ·  ' +
      worlds[c.home] +
      '  ·  360 m\n\n' +
      c.tip +
      '\nFinish the course in the same run.\n\n' +
      (locked
        ? 'Practice only. Unlock ' + crew[id][0] + ' to earn ' + prize + '.'
        : done
          ? '✓ ' + prize + ' earned'
          : 'First clear   ·   ' + prize),
    locked ? 'Free practice' : 'Start challenge',
    () => {
      if (daily && localDay() !== c.day) return challengeBrief(dailyCourse(localDay()));
      start(undefined, false, false, c);
    },
  );
  const pic = (wearing(id) ? portraits : sprites)[id].cloneNode();
  pic.className = 'portrait';
  $('details').append(pic);
  if (!daily && done) {
    const toggle = document.createElement('button');
    toggle.textContent = save.crowned[id] ? 'Remove crown' : 'Equip crown';
    toggle.onclick = () => {
      save.crowned[id] = !save.crowned[id];
      persist();
      challengeBrief(c);
    };
    $('details').append(toggle);
  }
  $('back').hidden = false;
  $('back').textContent = 'Challenges';
  $('back').onclick = challengeHub;
}
function challengeResults() {
  const c = g.challenge;
  const { clear, first } = g.award || { clear: false, first: false };
  const message = g.trial
    ? 'Practice · No progress saved'
    : first
      ? c.day != null
        ? 'First clear  +' + dailyPrize + ' ◆'
        : c.crown + ' unlocked and equipped'
      : clear
        ? 'Best time  ' + seconds(c.day != null ? save.daily.time : save.crowns[id])
        : c.tip;
  panel(
    clear ? (g.trial ? 'Practice clear' : 'Challenge clear') : g.dead ? 'Run ended' : 'Goal missed',
    c.name +
      '  ·  ' +
      Math.floor(g.d) +
      ' m  ·  ' +
      seconds(g.t) +
      '\n' +
      progressText(g) +
      '\n\n' +
      message +
      '\n' +
      styleSummary(),
    clear ? 'Challenges' : 'Try again',
    clear
      ? challengeHub
      : () => {
          menu();
          if (c.day != null && c.day !== localDay()) return challengeBrief(dailyCourse(localDay()));
          start(undefined, false, false, c);
        },
  );
  if (!clear) {
    const list = document.createElement('button');
    list.textContent = 'Challenges';
    list.onclick = challengeHub;
    $('details').append(list);
  }
}
$('challenges').onclick = challengeHub;
function practiceMap(remix = false) {
  dialog.close();
  panel(
    remix ? 'Legendary bosses' : 'Boss practice',
    'Choose a rival. Dodge each wave to return a pulse. Practice never changes your progress.',
    'Tour map',
    () => tourMap(remix),
  );
  bosses.forEach(([name, , , gap, color], i) => {
    const b = document.createElement('button');
    b.className = 'rival';
    b.disabled = remix && !tourOpen(save, i, true);
    b.style.borderColor = color;
    const pic = cast[i].cloneNode();
    pic.alt = '';
    b.append(pic, document.createTextNode(name + ' · ' + worlds[i]));
    b.onclick = () => {
      dialog.close();
      start(i, true, false, null, remix);
    };
    $('details').append(b);
  });
}
function tourMap(remix = false) {
  if (dialog.open) dialog.close();
  g = null;
  const records = remix ? save.legendaryRecords : save.records;
  const total = records.reduce((sum, r) => sum + (r?.stars || 0), 0);
  panel(
    'World Tour',
    crew[id][0] +
      '   ·   ' +
      total +
      ' / ' +
      tour.length * 3 +
      ' stars' +
      (save.owned.includes(id) ? '' : '   ·   Practice') +
      (remix
        ? '\nBeat each normal stop to unlock its rematch.'
        : '\nFinish a stop to unlock its Legendary race.'),
    'Runner select',
    menu,
  );
  const tabs = document.createElement('div');
  tabs.className = 'difficulty';
  for (const hard of [false, true]) {
    const tab = document.createElement('button');
    tab.textContent = hard ? '★ Legendary' : 'Normal';
    tab.setAttribute('aria-pressed', hard === remix);
    tab.onclick = () => tourMap(hard);
    tabs.append(tab);
  }
  $('details').append(tabs);
  const practice = document.createElement('button');
  practice.className = 'route';
  practice.textContent = 'Boss practice  ›';
  practice.onclick = () => practiceMap(remix);
  const routes = remix ? legendaryTour : tour;
  routes.forEach(({ distance }, i) => {
    const r = records[i],
      locked = !tourOpen(save, i, remix);
    const b = document.createElement('button');
    b.className = remix ? 'stop rematch' : 'stop';
    b.disabled = locked;
    b.style.backgroundImage = 'linear-gradient(90deg,#080c24ef,#0d113ba6),url("' + sky[i].src + '")';
    b.innerHTML =
      '<strong>' +
      worlds[i] +
      '</strong><span>' +
      medals(r?.stars ?? 0) +
      '</span><em>' +
      bosses[i][0] +
      ' · ' +
      distance +
      ' m</em><em>' +
      (locked ? (remix ? 'Beat normal' : 'Locked') : r?.boss ? seconds(r.time) : 'Start ›') +
      '</em>';
    b.onclick = () => briefing(i, remix);
    $('details').append(b);
  });
  if (!remix || save.records.some((r) => r?.stars)) $('details').append(practice);
}
function briefing(i, remix = false) {
  if (!tourOpen(save, i, remix)) return;
  dialog.close();
  const practice = !save.owned.includes(id);
  const { distance, target } = (remix ? legendaryTour : tour)[i];
  panel(
    worlds[i],
    (remix ? '★ LEGENDARY · Faster route and boss\n' : '') +
      crew[id][0] +
      '  ·  ' +
      distance +
      ' m\n' +
      bosses[i][0] +
      ' · ' +
      bosses[i][1] +
      (i === dangerZone
        ? '\nGrab winged stars for 3 blasts. Line up with an alien to clear its pack. Each alien pays 1 token.'
        : '\nDodge each wave to return a pulse.') +
      '\n\n★  Cross the finish line\n★  Finish with ' +
      target +
      ' tokens\n★  Finish without a shield save or shadow dash\n\n' +
      (practice ? 'Free trial · No records, rewards or unlocks.' : 'Earn 100 tokens for each new best star.'),
    practice ? 'Practice' : remix ? 'Race Legendary' : 'Race',
    () => start(i, false, false, null, remix),
  );
  const pic = cast[i].cloneNode();
  pic.className = 'portrait';
  $('details').append(pic);
  $('back').hidden = false;
  $('back').textContent = 'Tour map';
  $('back').onclick = () => tourMap(remix);
}
function styleSummary() {
  return (
    '\n' +
    g.style.toLocaleString() +
    ' pts  ·  Best chain ' +
    g.peak +
    '\n' +
    g.tricks +
    ' tricks  ·  ' +
    g.closeCalls +
    ' near misses' +
    (g.trial
      ? ''
      : '\nEarned ◆ ' +
        (save.bank - g.startBank).toLocaleString() +
        '  ·  Balance ◆ ' +
        save.bank.toLocaleString())
  );
}
function tourResults() {
  const result = g.award;
  const i = g.home;
  const next = i + 1;
  const success = g.finished;
  const clear = success && !g.trial;
  const remix = g.remix;
  const advance = clear && next < tour.length && tourOpen(save, next, remix);
  const again = () => start(i, g.practice, false, null, remix);
  const title = !success
    ? 'Try again'
    : g.trial
      ? 'Practice clear'
      : remix
        ? 'Legendary clear'
        : next === tour.length
          ? 'Tour complete'
          : 'Stage clear';
  const stats = g.practice
    ? seconds(g.t) + ' · ' + g.hits + ' pulses returned'
    : success
      ? seconds(g.t) + '   ·   ' + g.coins + ' tokens'
      : 'Reached ' + Math.floor(g.d) + ' / ' + g.finish + ' m';
  const note = g.trial
    ? 'Practice · No progress saved'
    : result
      ? (result.record ? 'New best time' : 'Best ' + seconds(result.time)) +
        '   ·   +' +
        result.bonus +
        ' star bonus'
      : g.crash === 'alien'
        ? 'Collect winged stars for three automatic blasts.'
        : g.bossTicks
          ? 'Watch the cue and dodge when it turns gold.'
          : 'Collect ' + g.target + ' tokens for a star';
  panel(
    title,
    (remix ? '★ Legendary · ' : '') +
      (g.bossTicks
        ? bosses[i][0] + (success ? ' defeated' : ' · ' + g.hits + '/' + g.waves.length + ' waves')
        : worlds[i]) +
      '\n' +
      stats +
      (i === dangerZone && !g.practice ? ' · ' + g.aliens + ' aliens cleared' : '') +
      '\n' +
      note +
      styleSummary(),
    advance ? 'Next stop' : 'Race again',
    advance ? () => briefing(next, remix) : again,
  );
  const row = document.createElement('div');
  row.className = 'medals';
  if (success) {
    const trophy = trophyArt.cloneNode();
    trophy.className = 'portrait';
    $('details').append(trophy);
  }
  row.textContent = g.practice ? '' : medals(result?.stars ?? 0);
  $('details').append(row);
  if (clear && !remix) {
    const rematch = document.createElement('button');
    rematch.className = 'rematch';
    rematch.textContent = result.unlocked ? '★ Legendary unlocked · Try it' : '★ Race Legendary';
    rematch.onclick = () => briefing(i, true);
    $('details').append(rematch);
  }
  if (advance) {
    const retry = document.createElement('button');
    retry.textContent = 'Race again';
    retry.onclick = () => {
      dialog.close();
      again();
    };
    $('details').append(retry);
  }
  const map = document.createElement('button');
  map.className = 'route';
  map.textContent = g.practice ? 'Boss practice' : 'Tour map';
  map.onclick = () => (g.practice ? practiceMap(remix) : tourMap(remix));
  $('details').append(map);
}
$('tour').onclick = () => tourMap();
function menu() {
  if (g && !g.trial) persist();
  musicFor(null);
  dialog.close();
  g = null;
  $('race').hidden = true;
  $('home').hidden = false;
  select(id);
}
function panel(title, info, ok, fn) {
  musicFor(null);
  $('details').replaceChildren();
  dialog.scrollTop = 0;
  paused = true;
  gesture = null;
  $('title').textContent = title;
  $('info').textContent = info;
  $('ok').textContent = ok;
  $('ok').onclick = () => {
    dialog.close();
    fn();
  };
  $('back').textContent = 'Runner select';
  $('back').hidden = !g;
  $('back').onclick = menu;
  dialog.showModal();
}
dialog.oncancel = (e) => {
  e.preventDefault();
  if (g && !g.dead && !g.finished) resume();
  else menu();
};
$('help').onclick = () => {
  panel('How to play', '', 'Got it', menu);
  const tips = [
    [
      'Swipe to steer',
      'Move left or right to dodge walls and drones. Swipe up over orange barriers and down under purple gates. Gold ramps launch you automatically.',
    ],
    [
      'Collect power-ups',
      'A shield saves one crash. Magnets draw in tokens for at least 7 seconds. Speed boosts protect you for 4 seconds.',
    ],
    [
      'Fire up Overdrive',
      'Collect 20 tokens, then double tap or press Overdrive to burst through obstacles.',
    ],
    [
      'Chain tricks',
      'Tap or swipe diagonally up in midair. Land for 2 tokens or dodge at the last instant for 1. Link moves within 3.5 seconds for up to 5× points. Shield saves break the chain.',
    ],
    [
      'Danger Zone',
      'Collect winged stars to load three automatic blasts. Line up with a monster to clear its pack. If empty, dodge through an open lane or use Overdrive.',
    ],
    ['Keyboard', 'Arrows to move, T to trick, Space for Overdrive and Esc to pause.'],
  ];
  for (const [name, text] of tips) {
    const tip = document.createElement('div'),
      heading = document.createElement('strong');
    tip.className = 'tip';
    heading.textContent = name;
    tip.append(heading, text);
    $('details').append(tip);
  }
};
function wardrobe() {
  const [name, trail, color] = legends[id];
  const owned = save.skins.includes(id),
    active = wearing(id);
  const ready = save.owned.includes(id);
  panel(
    name,
    crew[id][0] + '  ·  Legendary  ·  Cosmetic only',
    owned ? (active ? 'Use original' : 'Equip skin') : 'Free trial',
    () => {
      if (!owned) return start(undefined, false, true);
      save.wearing[id] = !active;
      persist();
      $('crew').children[id].firstChild.src = (wearing(id) ? portraits : sprites)[id].src;
      menu();
    },
  );
  const details = $('details');
  const card = document.createElement('div');
  card.className = 'legend';
  card.style.setProperty('--glow', color);
  card.append(portraits[id].cloneNode(), trail);
  details.append(card);
  const tabs = document.createElement('div');
  tabs.className = 'swatches';
  crew.forEach(([runner], i) => {
    const tab = document.createElement('button');
    tab.append(portraits[i].cloneNode());
    tab.setAttribute('aria-label', runner + ' · ' + legends[i][0]);
    tab.setAttribute('aria-pressed', i === id);
    tab.onclick = () => {
      select(i);
      wardrobe();
    };
    tabs.append(tab);
  });
  details.append(tabs);
  if (!owned) {
    const buy = document.createElement('button');
    buy.id = 'buySkin';
    buy.disabled = !ready || save.bank < skinCost;
    buy.textContent = ready
      ? 'Unlock ◆ ' + skinCost + '  ·  Balance ◆ ' + save.bank
      : 'Unlock ' + crew[id][0] + ' first';
    buy.onclick = () => {
      panel(
        'Unlock ' + name + '?',
        'Spend ' + skinCost + ' earned tokens and equip this skin on ' + crew[id][0] + '?',
        'Buy and equip',
        () => {
          if (buySkin(save, id)) {
            persist();
            $('crew').children[id].firstChild.src = portraits[id].src;
            tone(550, 0.4, 1650);
          }
          menu();
        },
      );
      $('back').hidden = false;
      $('back').textContent = 'Cancel';
      $('back').onclick = wardrobe;
    };
    details.append(buy);
  }
  $('back').hidden = false;
}
$('skins').onclick = wardrobe;
const partColors = ['#ff9957', '#ff6687', '#47dfff', '#ffda52', '#9ef95b'];
function workshop() {
  panel('Upgrade shop', '', 'Done', menu);
  const balance = document.createElement('strong');
  balance.className = 'balance';
  balance.setAttribute('role', 'status');
  $('info').append('For all owned runners', balance);
  function updateBalance() {
    balance.textContent = '◆ ' + save.bank.toLocaleString();
    $('bank').textContent = balance.textContent;
  }
  updateBalance();
  const cards = upgrades.map(([name, describe], i) => {
    const button = document.createElement('button');
    button.className = 'upgrade';
    button.style.setProperty('--part', partColors[i]);
    button.style.setProperty('--slot', i * 25 + '%');
    button.innerHTML =
      '<i aria-hidden="true"></i><strong></strong><small></small><div class="levels" aria-hidden="true"></div><span></span>';
    const [icon, label, effect, meter, cost] = button.children;
    label.textContent = name;
    for (let n = 0; n < prices.length; n++) meter.append(document.createElement('i'));
    function render() {
      const level = save.levels[i],
        price = prices[level];
      const benefit = describe(price ? level + 1 : level);
      effect.textContent = (price ? 'Next · ' : '') + benefit;
      cost.textContent = price ? '◆ ' + price : 'MAX';
      meter.dataset.level = level + '/' + prices.length;
      Array.from(meter.children).forEach((pip, j) => pip.classList.toggle('filled', j < level));
      button.disabled = !price || save.bank < price;
      button.classList.toggle('maxed', !price);
      button.setAttribute(
        'aria-label',
        name +
          ', level ' +
          level +
          ', ' +
          effect.textContent +
          ', ' +
          (price ? price + ' tokens' : 'maximum level'),
      );
    }
    button.onclick = () => {
      if (!buyUpgrade(save, i)) return;
      persist();
      tone(580, 0.21, 1120);
      updateBalance();
      cards.forEach((refresh) => refresh());
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        icon.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.17) rotate(-10deg)' }, { transform: 'scale(1)' }],
          { duration: 390 },
        );
        meter.animate([{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], { duration: 650 });
      }
    };
    $('details').append(button);
    render();
    return render;
  });
}
$('shop').onclick = workshop;
function resume() {
  dialog.close();
  paused = false;
  tap = -500;
  musicFor(g.world);
  last = performance.now();
}
function pause() {
  if (!g || paused || g.dead || g.finished) return;
  if (!g.trial) persist();
  panel(
    'Paused',
    worlds[g.world] +
      '  ·  ' +
      Math.floor(g.d) +
      ' m  ·  ' +
      g.style +
      ' pts\n' +
      (g.challenge ? progressText(g) : 'Swipe to steer, jump or slide. Tap midair to trick.'),
    'Resume',
    resume,
  );
  for (const [flag, title] of [
    ['sound', 'Sound effects'],
    ['music', 'Music'],
  ]) {
    const b = document.createElement('button');
    const refresh = () => {
      b.textContent = title + (save[flag] ? ' on' : ' off');
      b.setAttribute('aria-pressed', save[flag]);
    };
    refresh();
    b.onclick = () => {
      save[flag] = !save[flag];
      refresh();
      persist();
      if (flag === 'sound') tone(660);
    };
    $('details').append(b);
  }
}
$('pause').onclick = pause;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
async function start(stage, practice = false, preview = false, challenge = null, remix = false) {
  if (remix && !tourOpen(save, stage, true)) return;
  const racing = Number.isInteger(stage);
  const chosen = id;
  const legendary = preview || wearing(id);
  if (loading) return;
  const name = (legendary ? 'legend' : 'pose') + id;
  const sheet = activeName === name ? activeSheet : img(name);
  props ??= img('props');
  flips ??= img('tricks');
  // Unlock audio in the initiating gesture, before awaiting image decoding.
  audioReady();
  loading = true;
  $('loading').hidden = false;
  $('home').inert = true;
  try {
    const required = [...sky, sheet, props, flips, swarm, ...(racing ? [cast[stage]] : [])];
    await Promise.all(required.map((s) => s.decode()));
  } catch {
    activeName = null;
    props = flips = null;
    panel('Art unavailable', 'Reload the game to try again.', 'OK', menu);
    return;
  } finally {
    loading = false;
    $('loading').hidden = true;
    $('home').inert = false;
  }
  if (chosen !== id || dialog.open || document.hidden) return;
  activeSheet = sheet;
  activeName = name;
  tone(330, 0.32, 990);
  const trial = preview || practice || !save.owned.includes(id);
  const tutorial = !save.introduced;

  if (!trial) save.id = id;
  persist();
  $('race').classList.remove('crashed', 'won');
  g = challenge
    ? challengeRun(id, challenge, trial)
    : racing
      ? tourRun(id, stage, trial, practice, remix)
      : create(id, Math.floor(Math.random() * 4294967296), save.home, tutorial);
  $('race').classList.toggle('rematch', !!g.remix);
  g.trial = trial;
  g.startBank = save.bank;
  g.crown = !!(save.crowns[id] && save.crowned[id]) || !!(challenge?.crown && !save.crowns[id]);
  g.legendary = !!legendary;
  g.preview = preview;
  equip(g, save.levels);
  $('boost').hidden = !!g.practice;
  $('course').hidden = !g.finish;
  if (g.finish) {
    $('course').max = g.finish;
    $('course').value = 0;
  }
  $('race').hidden = false;
  $('home').hidden = true;
  tap = -500;
  elapsed = 0;
  resume();
}
$('trial').onclick = start;
$('play').onclick = () => {
  if (save.owned.includes(id)) start();
  else
    panel(
      'Unlock ' + crew[id][0] + '?',
      crew[id][2] + '\n\nSpend ' + crew[id][1] + ' earned tokens?',
      'Unlock',
      () => {
        unlock(save, id);
        tone(520, 0.35, 1560);
        menu();
        persist();
      },
    );
  $('back').hidden = false;
};
function action(k) {
  if (!g || paused) return;
  const prior = g.move,
    air = g.air,
    slide = g.slide,
    bursts = g.bursts,
    lane = g.lane;
  act(g, k);
  if (!prior && g.move) tone(470, 0.23, 1260);
  if (g.air > air) tone(g.extra ? 520 : 330, 0.21, g.extra ? 1350 : 880);
  if (!slide && g.slide) whoosh(2400, 250, 0.32);
  if (g.lane !== lane) whoosh(1200, 400, 0.105);
  if (g.bursts > bursts) {
    tone(95, 0.5, 480, 0, 'triangle', 0.07);
    whoosh(210, 3800, 0.51);
    chime([392, 587, 784]);
  }
}
$('boost').onclick = () => action('boost');
window.onkeydown = (e) => {
  if (!g || e.repeat) return;
  if (e.key === 'Escape') {
    if (!paused) {
      e.preventDefault();
      pause();
    }
    return;
  }
  if (paused) return;
  const k = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
    t: 'trick',
    T: 'trick',
    ' ': 'boost',
  }[e.key];
  if (k) {
    e.preventDefault();
    action(k);
  }
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  if (e.isPrimary) gesture = e;
};
function swipe(e) {
  if (gesture?.pointerId !== e.pointerId) return;
  const dx = e.clientX - gesture.clientX,
    dy = e.clientY - gesture.clientY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 19) {
    const diagonal = dy < 0 && Math.abs(dx) >= -dy * 0.5 && Math.abs(dx) <= -dy * 1.4;
    if (diagonal && g && !g.move && airtime(g) >= 18) action('trick');
    else action(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    gesture = null;
    tap = -500;
  } else if (e.type === 'pointerup') {
    if (e.timeStamp - tap < 320) action('boost');
    else action('trick');
    tap = e.timeStamp;
    gesture = null;
  }
}
canvas.onpointermove = canvas.onpointerup = swipe;
canvas.onpointercancel = () => (gesture = null);
function hud(key, value) {
  const el = $(key);
  if (el.textContent !== value) el.textContent = value;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!g || paused) return;
  elapsed += Math.min(100, now - last);
  last = now;
  const oldWorld = g.world,
    oldAliens = g.aliens,
    oldPickups = g.pickups,
    oldTokens = g.styleTokens,
    oldStyle = g.style,
    oldCharge = g.charge,
    oldGuard = g.guard,
    oldShield = g.shield,
    coins = g.coins,
    previousNotice = g.until;
  while (elapsed >= 1000 / 60) {
    tick(g);
    elapsed -= 1000 / 60;
  }
  if (!g.finish && !g.trial && g.tutorial && g.d > 31) save.introduced = true;
  if (g.style !== oldStyle) {
    if (g.feat?.label === 'Near miss') {
      whoosh(3900, 700, 0.22);
      chime([880, 1320]);
    } else {
      const note = [392, 494, 587, 740, 880][Math.max(0, Math.min(5, g.chain) - 1)];
      chime([note, note * 1.5]);
    }
    if (!g.trial) {
      save.bank += g.styleTokens - oldTokens;
      if (!g.finish) save.bestStyle = Math.max(save.bestStyle, g.style);
    }
  }
  if (g.world !== oldWorld) musicFor(g.world);
  if (g.aliens > oldAliens) {
    tone(1260, 0.18, 140, 0, 'triangle', 0.095);
    tone(640, 0.13, 1280, 0.08, 'sine', 0.045);
  }
  if (oldPickups !== g.pickups || (!oldGuard && g.guard))
    chime(
      g.guard && !oldGuard ? [392, 523, 784] : g.notice === 'Magnet' ? [587, 880, 1175] : [330, 494, 659],
    );
  if ((oldGuard && !g.guard) || (oldShield && !g.shield)) {
    whoosh(3800, 180, 0.34);
    chime([988, 659, 330]);
  }
  if (oldCharge < 20 && g.charge === 20) chime([523, 659, 784, 1046]);
  const payout = reward(save.missions, g);
  if (payout) {
    save.bank += payout;
    g.bonus += payout;
    g.notice = 'Mission complete  +' + payout + ' ◆';
    g.until = g.t + 85;
    tone(660, 0.45, 1750);
  }
  const checkpoint =
    !g.trial &&
    (payout || g.pickups !== oldPickups || (Math.floor(g.d) % 10 === 0 && g.savedAt !== Math.floor(g.d)));
  if (previousNotice !== g.until && g.notice.endsWith('leap')) tone(230, 0.58, 1240);
  if (g.coins > coins) {
    g.spark = g.t;
    const ping = [784, 880, 988, 1175, 1319][(g.coins - 1) % 5];
    tone(ping, 0.14, ping, 0, 'sine', 0.031);
    tone(ping * 2, 0.09, ping * 2, 0.012, 'sine', 0.009);
    if (!g.trial) {
      save.bank += earnings(g, g.coins) - earnings(g, coins);
    }
  }
  if (!g.trial && (checkpoint || g.coins !== coins || g.style !== oldStyle)) {
    g.savedAt = Math.floor(g.d);
    persist();
  }
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    r = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
    ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  draw(ctx, g, sky, activeSheet, w, h, cast[g.home], props, flips, swarm);
  hud('coins', (g.practice ? 'Practice · ' : g.trial ? 'Trial · ' : '') + '◆ ' + g.coins);
  let status = [
    worlds[g.world],
    g.guard ? 'Shield' : '',
    g.magnet ? 'Magnet ' + Math.ceil(g.magnet / 60) + 's' : '',
    g.rush ? 'Rush ' + Math.ceil(g.rush / 60) + 's' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  hud('meters', g.finish ? Math.ceil(g.finish - g.d) + ' m left' : Math.floor(g.d) + ' m');
  if (g.finish) {
    $('course').value = g.d;
    status =
      seconds(g.t) +
      '   ·   ◆ ' +
      g.coins +
      '/' +
      g.target +
      '   ·   ' +
      (g.saves ? 'Save used' : 'Clean') +
      (g.guard ? '   S' : '') +
      (g.magnet ? '   M' : '') +
      (g.rush ? '   »' : '');
  }
  if (g.challenge) status = progressText(g);
  let hint =
    g.t < g.until
      ? g.notice
      : !g.tutorial
        ? g.d < 22
          ? 'Swipe to steer, jump or slide'
          : ''
        : g.d > 218 && g.d < 240
          ? 'Auto launch · Aim for the center'
          : g.d > 270 && g.d < 300
            ? 'Dodge the drone · Avoid the red lane'
            : g.d < 30
              ? '↑  Swipe up to jump'
              : g.d > 180 && g.d < 210
                ? '↓  Swipe down to slide'
                : g.d > 34 && g.d < 64
                  ? '←  Swipe to change lanes  →'
                  : '';
  const hunting = g.world === dangerZone && !g.bossTicks;
  $('blaster').hidden = !hunting;
  if (hunting) {
    hud('blaster', '★ ' + g.blasts + ' / 3 · ' + g.aliens + ' aliens');
    if (g.d % period < 12 && !g.blasts) hint = 'Collect the winged star';
    else if (g.tutorial && g.t >= g.until) hint = '';
    else if (g.notice === 'Star Blaster' && g.t < g.until) hint = 'Star Blaster · Auto fire';
  }
  if (g.bossTicks) {
    if (g.practice) hud('coins', 'Practice');
    const [name, , , , tint] = bosses[g.home];
    const wave = g.waves[g.hits],
      remaining = g.waves.length - g.hits;
    status = name + '  ' + '◆'.repeat(remaining) + '◇'.repeat(g.hits);
    $('status').style.color = tint;
    const left = wave ? wave.z - g.d : 0;
    $('course').max = 32;
    $('course').value = wave ? Math.min(32, left) : 0;
    $('course').style.accentColor = tint;
    const ready = left <= g.bossPace * 0.57;
    hint = !wave
      ? '★  ' + name + ' defeated'
      : left > 32 && g.hits === 0
        ? name + ' approaches'
        : wave.safe !== null
          ? wave.prompt
          : wave.prompt + (ready ? ' NOW' : ' · Get ready');
    $('hint').classList.toggle('urgent', !!wave && ready);
    if (g.pulse && g.lastPulse !== g.pulse) {
      g.lastPulse = g.pulse;
      tone(420, 0.24, 1200);
    }
    if (wave && ready && g.cue !== wave.z) {
      g.cue = wave.z;
      tone(760, 0.13, 430);
    }
  } else {
    $('hint').classList.remove('urgent');
    $('status').style.color = '';
    $('course').style.accentColor = '';
  }
  hud('status', g.remix ? '★ Legendary · ' + status : status);
  hud('hint', hint);
  const inTrick = g.move && g.t - g.move.start < g.move.duration;
  const recent = g.feat && g.t - g.feat.t < 60;
  const canTrick = !g.move && airtime(g) >= 18;
  hud('styleScore', g.style.toLocaleString() + ' PTS');
  hud('combo', g.chain ? '×' + Math.min(g.chain, 5) + '  ·  ' + g.chain + ' chain' : '');
  $('meter').style.transform = 'scaleX(' + (g.chain ? (g.chainUntil - g.t) / chainWindow : 0) + ')';
  hud(
    'feat',
    inTrick
      ? signatures[id]
      : canTrick
        ? 'Tap to trick'
        : recent
          ? g.feat.label + '  +' + g.feat.points + (g.feat.tokens ? '  ◆ +' + g.feat.tokens : '')
          : '',
  );
  $('feat').classList.toggle('close', !!recent && g.feat.label === 'Near miss' && !inTrick && !canTrick);
  const pct = g.boost ? (g.boost / g.duration) * 100 : g.charge * 5;
  $('boost').style.background = 'linear-gradient(90deg,#00cddf ' + pct + '%,#11143aed ' + pct + '%)';
  hud(
    'boost',
    g.boost ? '⚡ Overdrive' : g.charge === 20 ? 'Tap for Overdrive' : 'Overdrive   ' + g.charge + ' / 20',
  );
  if (g.finished) {
    paused = true;
    musicFor(null);
    g.award = g.challenge ? awardChallenge(g, save) : awardTour(g, save);
    if (!g.trial) persist();
    $('race').classList.add('won');
    if (g.challenge && !g.award.clear) chime([659, 523, 392], 0.115);
    else chime([523, 659, 784, 1046, 1568], 0.09);
    setTimeout(g.challenge ? challengeResults : tourResults, 720);
  } else if (g.dead) {
    paused = true;
    musicFor(null);
    tone(180, 0.35, 43, 0, 'triangle', 0.08);
    whoosh(1700, 90, 0.27);
    $('race').classList.add('crashed');
    setTimeout(results, 430);
  }
}
function results() {
  tone(280, 0.42, 55);
  if (g.challenge) return challengeResults();
  if (g.finish) {
    tourResults();
    return;
  }
  const d = Math.floor(g.d),
    record = d > save.best;
  if (g.trial) {
    panel(
      (g.preview ? legends[id][0] : crew[id][0]) + ' trial',
      d +
        ' m   ·   ' +
        g.coins +
        ' tokens collected\nTrial runs don’t save tokens or records.' +
        styleSummary(),
      'Try again',
      () => start(undefined, false, g.preview),
    );
    return;
  }
  save.best = Math.max(d, save.best);
  persist();
  panel(
    record ? 'New best!' : 'Run complete',
    worlds[g.world] +
      '  ·  ' +
      d +
      ' m  ·  Best ' +
      save.best +
      ' m\n' +
      ({
        jump: 'Swipe up before the orange hurdle.',
        slide: 'Swipe down before the purple gate.',
        wall: 'Change lanes to avoid the red wall.',
        alien: 'Grab the winged star to clear the alien pack.',
        drone: 'Leave the red lane before the drone arrives.',
      }[g.crash] || '') +
      '\n◆ ' +
      g.coins +
      ' collected' +
      (g.rate && earnings(g, g.coins) > g.coins
        ? '  +' + (earnings(g, g.coins) - g.coins) + ' upgrade'
        : '') +
      (g.bonus ? '  +' + g.bonus + ' missions' : '') +
      styleSummary() +
      '\nBest score ' +
      save.bestStyle.toLocaleString(),
    'Run again',
    start,
  );
  goals();
}
requestAnimationFrame(frame);
