import { CONFIG as C, GYM_TIERS, ITEMS, MOVES, MOVE_EFFECTS, SPECIES, TYPES } from '../../carts/novamon/assets/data.mjs';
import { makeMon, matchup, nameOf, statsFor } from '../../carts/novamon/code.js';

export const ASSETS = '../../carts/novamon/assets/';
const champion = { color: '#f6c963', symbol: '♛' };
const theme = type => TYPES[type] ?? champion;
export const color = type => theme(type).color;
export const typeBadge = type => '<span class="type" style="--type:' + color(type) + '">' + theme(type).symbol + ' ' + type + '</span>';

export const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function art(mon, className = '', lazy = false) {
  const species = SPECIES[typeof mon === 'string' ? mon : mon.species];
  return '<img class="mon-art ' + className + '" src="' + ASSETS + 'mons/' + species.id + '.webp" alt="" draggable="false"' + (lazy ? ' loading="lazy"' : '') + '>';
}

function itemArt(icon, type) {
  const attributes = type ? 'class="item-art charm" style="--type:' + color(type) + '"' : 'class="item-art"';
  return '<img ' + attributes + ' src="' + ASSETS + 'items/' + icon + '.webp" alt="" draggable="false">';
}

export function itemLine(item) {
  return item ? '<span>' + itemArt(ITEMS[item].icon, ITEMS[item].type) + ' ' + escape(item) + '</span>' : '<span>Empty item slot</span>';
}

export function button(action, label, { data = '', className = '', disabled = false, attributes = '' } = {}) {
  return '<button type="button" class="' + className + '" data-action="' + action + '" ' + data +
    (disabled ? ' disabled' : '') + ' ' + attributes + '>' + label + '</button>';
}

const primary = (action, label, options) => button(action, label, { ...options, className: 'primary' });
const secondary = (action, label, options) => button(action, label, { ...options, className: 'secondary' });
const header = (title, text = '') => '<header class="section-head"><h1>' + title + '</h1>' + (text ? '<p>' + text + '</p>' : '') + '</header>';
const stack = (...children) => '<div class="actions">' + children.join('') + '</div>';
const controls = (...children) => '<div class="actions dock">' + children.join('') + '</div>';

export function gymTitle(gym) {
  return gym.type === 'Champion' ? 'Champion' : gym.type + ' Gym';
}

export const arenaStyle = type => '--type:' + color(type) + ';--arena:url(' + ASSETS + 'arena-' + type.toLowerCase() + '.webp)';

function medal(type, classes = '') {
  return '<span class="medal ' + classes + '" style="--type:' + color(type) + '" aria-hidden="true">' + theme(type).symbol + '</span>';
}

export function title(save, date, countdown) {
  const run = save.run;
  const hasRun = run && run.step !== 'over';
  const done = save.daily.date === date && save.daily.done;
  const dailyInProgress = hasRun && run.mode === 'daily' && run.date === date;
  const dailyStatus = done ? save.daily.badges + '/8 badges · Next in ' + countdown
    : dailyInProgress ? 'In progress' : 'Same gyms and drafts for everyone today';
  return '<section class="title">' +
    '<h1 class="sr-only">Novamon Gym Challenge</h1><img class="poster" src="' + ASSETS + 'poster.png" alt="" width="1200" height="630">' +
    '<div class="title-body">' + stack(
      hasRun ? primary('resume', 'Continue ' + (run.mode === 'daily' ? 'Daily Challenge' : run.mode === 'practice' ? 'Practice' : 'Run')) : '',
      primary('start-daily', (done ? 'Practice Today’s Daily' : 'Daily Challenge') + '<small>' + dailyStatus + '</small>'),
      secondary('start-free', 'Free Run' + (save.settings.easy ? ' <small>Easy mode</small>' : '')),
      done ? button('share-today', 'Share today’s result') : '',
      run?.step === 'over' ? button('resume', 'Last run summary') : '',
      '<div class="split">' + button('dex', 'Novadex') + button('help', 'How to play') + '</div>',
    ) +
    '<dl class="records"><div><dt>Best run</dt><dd>' + save.records.bestBadges + '/8</dd></div>' +
    '<div><dt>Champion wins</dt><dd>' + save.records.championWins + '</dd></div>' +
    '<div><dt>Daily streak</dt><dd>' + save.records.dailyStreak + '</dd></div>' +
    '<div><dt>Best Daily</dt><dd>' + save.records.bestDaily + '/8</dd></div></dl></div></section>';
}

export function starter(run, index) {
  const species = SPECIES[run.starters[index]];
  const mon = makeMon(species.id, C.starterLevel + (run.easy ? C.easyLevels : 0));
  return header('Choose your starter', 'A Normal-type partner will join you for the first route.') +
    '<div class="starter-picker" id="starter-picker">' +
    button('starter-prev', '‹', { className: 'circle', attributes: 'aria-label="Previous starter"' }) +
    '<div class="starter-panel" style="--type:' + color(species.type) + '">' + art(mon) +
    '<h2>' + species.name + '</h2><div class="chips">' + typeBadge(species.type) + '<span>Lv. ' + mon.level + '</span></div>' +
    '<p>' + species.moves.join(' · ') + '</p></div>' +
    button('starter-next', '›', { className: 'circle', attributes: 'aria-label="Next starter"' }) +
    '</div><div class="starter-options" aria-label="Starters">' +
    run.starters.map((id, i) => button('starter-index', art(id) + '<span class="sr-only">' + SPECIES[id].name + '</span>', {
      data: 'data-index="' + i + '"', attributes: 'aria-pressed="' + (index === i) + '"',
    })).join('') + '</div>' + controls(primary('choose-starter', 'Choose ' + species.name));
}

function gymPreview(gym, index) {
  const ace = gym.team.at(-1);
  const hasAce = index >= C.acePreviewGym - 1;
  return '<div class="gym-preview" style="' + arenaStyle(gym.type) + '"><div>' +
    '<p>Next gym · ' + (index + 1) + '/8</p><h2>' + gymTitle(gym) + '</h2>' +
    '<p>' + gym.leader + ' · ' + gym.count + ' mons · Lv. ' + gym.level + '</p>' +
    (hasAce ? '<p>Ace · ' + nameOf(ace) + ' (' + SPECIES[ace.species].type + ')</p>' : '') +
    '</div>' + (hasAce ? art(ace) : medal(gym.type)) + '</div>';
}

export function teamButton(run) {
  return button('team', 'Team <span class="team-icons">' + run.team.map(mon =>
    '<span class="team-icon" title="' + escape(nameOf(mon)) + '" style="--type:' + color(SPECIES[mon.species].type) + '">' + art(mon) + '</span>',
  ).join('') + '</span><span aria-hidden="true">›</span>', { className: 'team-bar' });
}

export function route(run) {
  const gym = run.gyms[run.gymIndex];
  return gymPreview(gym, run.gymIndex) +
    '<div class="route-map"><ol aria-label="Gym route">' + run.gyms.map((entry, i) => {
      const current = i === run.gymIndex;
      const won = i < run.gymIndex;
      const dots = Array.from({ length: C.draftsPerRoute }, (_, j) => '<i class="' +
        (won || (current && j < run.drafted) ? 'done' : current && j === run.drafted ? 'now' : '') + '"></i>').join('');
      return '<li class="' + (current ? 'current' : won ? 'won' : 'future') + '"' + (current ? ' aria-current="step"' : '') +
        '><span class="route-dots" aria-hidden="true">' + dots + '</span>' + medal(entry.type) +
        '<span><b>' + gymTitle(entry) + '</b>' + (current ? '<small>' + run.drafted + ' of 2 drafts</small>' : '') + '</span></li>';
    }).join('') + '</ol></div>' +
    controls(teamButton(run), primary(run.deal ? 'draft' : 'intro', run.deal ? 'Draft' : 'Challenge Gym'));
}

function statLine(mon, team = []) {
  return '<dl class="stats">' + Object.entries(statsFor(mon)).map(([stat, value]) => {
    const average = team.length ? team.reduce((sum, member) => sum + statsFor(member)[stat], 0) / team.length : value;
    const arrow = value > average ? ' <span class="up" aria-label="above team average">▲</span>'
      : value < average ? ' <span class="down" aria-label="below team average">▼</span>' : '';
    return '<div><dt>' + (stat === 'hp' ? 'HP' : stat[0].toUpperCase() + stat.slice(1)) + '</dt><dd>' + value + arrow + '</dd></div>';
  }).join('') + '</dl>';
}

function matchupLabel(mon, type) {
  if (type === 'Champion') return 'Mixed-type gym';
  const value = matchup(mon, type);
  return value > 1 ? 'Strong vs ' + type : value < 1 ? 'Weak vs ' + type : 'Neutral vs ' + type;
}

function moveLine(name) {
  const { type, power, tag } = MOVES[name];
  return '<div class="move-line"><strong>' + name + '</strong>' + typeBadge(type) +
    '<span>' + power + ' power' + (tag ? ' · ' + MOVE_EFFECTS[tag] : '') + '</span></div>';
}

function cardFace(card, gym, run) {
  if (card.kind === 'mon') {
    const species = SPECIES[card.value];
    const mon = makeMon(card.value, gym.par + (run.easy ? C.easyLevels : 0));
    return { color: color(species.type), image: art(mon), name: species.name, sub: matchupLabel(mon, gym.type) };
  }
  if (card.kind === 'item') {
    return { color: '#ffcf5f', image: itemArt(ITEMS[card.value].icon, ITEMS[card.value].type), name: card.value, sub: 'Held item' };
  }
  if (card.kind === 'training') return { color: '#9bd56a', image: itemArt('training'), name: 'Training', sub: '+2 levels' };
  return { color: '#ed91c9', image: '✦', name: 'Move Tutor', sub: 'Learn a move' };
}

function cardDetails(card, gym, run) {
  if (card.kind === 'mon') {
    const species = SPECIES[card.value];
    const mon = makeMon(card.value, gym.par + (run.easy ? C.easyLevels : 0));
    return '<div class="chips">' + typeBadge(species.type) + '<span>Lv. ' + mon.level + ' · ' + species.role + '</span></div>' +
      statLine(mon, run.team) + mon.moves.map(moveLine).join('');
  }
  if (card.kind === 'item') return '<p>' + ITEMS[card.value].text + '. Equip it from the team screen.</p>';
  if (card.kind === 'training') return '<p>Give one mon up to two levels. You’ll see the new stats before you choose.</p>';
  return card.value.map(moveLine).join('');
}

export function draftScreen(run, index) {
  const gym = run.gyms[run.gymIndex];
  const card = run.deal[index];
  return header('Pick 1 of 3', 'Draft ' + (run.drafted + 1) + ' of 2 · ' + gymTitle(gym) + ' ahead') +
    '<div class="draft-grid">' + run.deal.map((offer, i) => {
      const face = cardFace(offer, gym, run);
      return button('select-card', '<strong>' + escape(face.name) + '</strong><span class="card-art">' + face.image +
        '</span><small>' + face.sub + '</small>', {
        data: 'data-index="' + i + '" style="--type:' + face.color + '"',
        className: 'draft-card',
        attributes: 'aria-pressed="' + (i === index) + '"',
      });
    }).join('') + '</div>' +
    (card ? '<section class="panel card-details" aria-label="Selected card">' + cardDetails(card, gym, run) + '</section>' : '') +
    controls(primary('take', 'Take', { disabled: !card }), '<div class="split">' +
      button('reroll', 'Reroll (' + run.rerolls + ' left)', { disabled: !run.rerolls }) + button('skip-card', 'Skip') + '</div>',
    '<div class="split">' + button('route', '‹ Route') + button('team', 'Team') + '</div>');
}

export function draftTarget(run, card, target) {
  const row = (mon, i, detail) => button('card-target', art(mon) + '<span><b>' + escape(nameOf(mon)) +
    '</b><small>' + detail + '</small></span>', { className: 'target-row', data: 'data-slot="' + i + '"' });
  if (card.kind === 'mon') return {
    title: 'Release who?',
    body: '<p>Your team is full. Pick a mon to release and keep its held item.</p>' +
      run.team.map((mon, i) => row(mon, i, 'Lv. ' + mon.level + ' · ' + SPECIES[mon.species].type)).join(''),
  };
  if (card.kind === 'training') return {
    title: 'Train a mon',
    body: run.team.map((mon, i) => {
      if (mon.level >= C.maxLevel) return '';
      const level = Math.min(C.maxLevel, mon.level + C.trainingLevels);
      const current = statsFor(mon);
      const next = statsFor({ ...mon, level });
      const change = Object.entries(next).map(([stat, value]) => '+' + (value - current[stat]) + ' ' +
        (stat === 'hp' ? 'HP' : stat)).join(' · ');
      return row(mon, i, 'Lv. ' + mon.level + ' → ' + level + '<br>' + change);
    }).join('') || '<p>Every mon is at max level.</p>',
  };
  if (target === null) return {
    title: 'Teach a mon',
    body: run.team.map((mon, i) => card.value.some(move => !mon.moves.includes(move)) ?
      row(mon, i, mon.moves.join(' · ')) : '').join('') || '<p>Your team already knows the offered moves.</p>',
  };
  const mon = run.team[target];
  return {
    title: 'Teach ' + escape(nameOf(mon)),
    body: card.value.filter(move => !mon.moves.includes(move)).map(move => '<section class="panel">' +
      moveLine(move) + '<p>Replace a move</p>' + mon.moves.map((name, replace) => button('learn', name, {
        data: 'data-move="' + encodeURIComponent(move) + '" data-replace="' + replace + '"', className: 'secondary',
      })).join('') + '</section>').join(''),
  };
}

export function teamScreen(run) {
  const type = run.gyms[run.gymIndex].type;
  return header('Your team', 'Drag the handles to set your battle order.') +
    '<ol class="team-list">' + Array.from({ length: C.maxTeam }, (_, i) => {
      const mon = run.team[i];
      if (!mon) return '<li class="vacant"><span>' + (i + 1) + '</span> Empty slot</li>';
      return '<li class="team-row" data-team-slot="' + i + '"><span class="order">' + (i + 1) + '</span>' +
        button('mon-detail', art(mon) + '<span><strong>' + escape(nameOf(mon)) + '</strong><small>Lv. ' + mon.level +
          ' · ' + SPECIES[mon.species].type + '</small><small>' + itemLine(mon.item) + '</small><small>' +
          matchupLabel(mon, type) + '</small></span>', { data: 'data-slot="' + i + '"', className: 'mon-open' }) +
        button('reorder-options', '<span aria-hidden="true"></span>', {
          className: 'team-grip',
          disabled: run.team.length < 2,
          data: 'data-slot="' + i + '"',
          attributes: 'aria-haspopup="dialog" aria-label="Reorder ' + escape(nameOf(mon)) + ', position ' + (i + 1) + '"',
        }) + '</li>';
    }).join('') + '</ol><p id="team-status" class="sr-only" role="status"></p><p class="bag-note">' + run.items.length + ' unequipped item' + (run.items.length === 1 ? '' : 's') + ' in bag</p>' +
    controls(primary('team-back', 'Done'));
}

export function teamPositions(run, from) {
  return {
    title: 'Move ' + escape(nameOf(run.team[from])),
    body: '<p>Choose a new spot in the battle order.</p>' + run.team.map((mon, to) =>
      button('reorder', 'Position ' + (to + 1) + ' · ' + (to === from ? 'Current position' : escape(nameOf(mon))), {
        className: 'secondary',
        data: 'data-slot="' + from + '" data-to="' + to + '"',
        disabled: from === to,
      })).join(''),
  };
}

export function monDetail(mon, slot, bestGym) {
  const species = SPECIES[mon.species];
  const inTeam = slot !== null;
  return {
    title: escape(nameOf(mon)),
    body: '<div class="detail-art" style="--type:' + color(species.type) + '">' + art(mon) + '</div>' +
      '<div class="chips">' + typeBadge(species.type) + '<span>' + species.role + (inTeam ? ' · Lv. ' + mon.level : '') + '</span></div>' +
      statLine(mon) + mon.moves.map(moveLine).join('') +
      (inTeam ? '<div class="held">' + itemLine(mon.item) + (mon.item ? '<p>' + ITEMS[mon.item].text + '</p>' : '') + '</div>' +
        '<div class="split">' + button('items', 'Move item', { data: 'data-slot="' + slot + '"' }) +
        button('rename', 'Rename', { data: 'data-slot="' + slot + '"' }) + '</div>'
        : '<p>Best gym reached · ' + (bestGym || '—') + '</p>'),
  };
}

export function itemPicker(run, slot) {
  const options = [
    ...run.items.map((item, i) => ({ item, owner: 'In your bag', data: 'data-item="' + i + '"' })),
    ...run.team.flatMap((mon, i) => mon.item && i !== slot ?
      [{ item: mon.item, owner: 'Held by ' + escape(nameOf(mon)), data: 'data-from="' + i + '"' }] : []),
  ];
  return {
    title: 'Item for ' + escape(nameOf(run.team[slot])),
    body: options.map(({ item, owner, data }) => button('equip', itemArt(ITEMS[item].icon, ITEMS[item].type) + ' <span><strong>' + escape(item) +
      '</strong><small>' + ITEMS[item].text + ' · ' + owner + '</small></span>', {
      data: data + ' data-slot="' + slot + '"', className: 'target-row',
    })).join('') + (run.team[slot].item ? button('equip', 'Put held item back in bag', { data: 'data-slot="' + slot + '"' }) : '') +
    (!options.length && !run.team[slot].item ? '<p>Draft a held item to give it to a mon.</p>' : ''),
  };
}

const gymGreetings = {
  Normal: 'A good team can make simple moves shine.',
  Fire: 'Can your team take the heat?',
  Water: 'Let’s see if your team can turn the tide.',
  Electric: 'Ready to make some sparks?',
  Grass: 'Show me what your team has grown into.',
  Ice: 'Take a breath. That chill is part of the challenge.',
  Fighting: 'Step into the ring!',
  Poison: 'Watch your footing. This gym is full of surprises.',
  Ground: 'Let’s see how well your team holds its ground.',
  Flying: 'Keep your eyes on the sky!',
  Psychic: 'I wonder what your first mon will do.',
  Bug: 'Little mons can make a big impression.',
  Rock: 'Can you crack my team’s guard?',
  Ghost: 'I hope your team is ready for a surprise.',
  Dragon: 'You’ve done well to make it this far.',
  Champion: 'One battle left. Show me what your team can do!',
};

export function intro(run) {
  const gym = run.gyms[run.gymIndex];
  const greeting = gymGreetings[gym.type];
  return header(gymTitle(gym), 'Gym ' + (run.gymIndex + 1) + ' of 8') +
    '<div class="intro-arena" style="' + arenaStyle(gym.type) + '">' +
    '<img src="' + ASSETS + 'leaders/' + gym.type.toLowerCase() + '.webp" alt="">' + '<h2>' + gym.leader + '</h2><p>“' + greeting + '”</p></div>' +
    '<p class="versus"><strong>' + run.team.length + '</strong> of your mons <span> vs </span><strong>' + gym.count +
    '</strong> gym mons</p>' + controls(primary('fight', 'Fight!'), button('route', '‹ Route'));
}

export function battleShell(gym) {
  return '<section class="battle" style="' + arenaStyle(gym.type) + '">' +
    '<header><h1>' + gymTitle(gym) + '</h1><p>Auto-battle</p></header>' +
    '<div class="arena" id="arena"></div><div class="battle-message" id="battle-message" role="status" aria-live="polite"></div>' +
    '<div class="playback" aria-label="Battle speed">' + [1, 2, 4].map(speed => button('speed', '×' + speed, {
      data: 'data-speed="' + speed + '"', attributes: 'aria-pressed="false"',
    })).join('') + button('end-viewer', 'Skip') + '</div></section>';
}

function healthPanel(mon, hp, side) {
  const max = statsFor(mon).hp;
  return '<div class="health side-' + side + '" data-health="' + side + '"><div><strong>' + escape(nameOf(mon)) +
    '</strong><small>Lv. ' + mon.level + '</small></div>' + typeBadge(SPECIES[mon.species].type) +
    '<div class="hp-meter" role="meter" aria-label="HP" aria-valuemin="0" aria-valuemax="' + max +
    '" aria-valuenow="' + hp + '" style="--health:' + (100 * hp / max) + '%"><i></i><b>' + hp + '/' + max + '</b></div></div>';
}

export function battleArena(teams, active, hp) {
  return [1, 0].map(side => {
    const index = active[side];
    const mon = teams[side][index];
    return '<div class="battle-team side-' + side + '">' + teams[side].map((member, i) =>
      '<span class="team-icon ' + (i < index || (i === index && hp[side] === 0) ? 'fainted' : i === index ? 'active' : '') +
      '" title="' + escape(nameOf(member)) + '">' + art(member) + '</span>').join('') + '</div>' +
      (mon ? healthPanel(mon, hp[side], side) + '<div class="fighter side-' + side + (hp[side] ? '' : ' fallen') +
      '" data-fighter="' + side + '">' + art(mon) + '</div>' : '');
  }).join('');
}

export function battleMessage(event, teams) {
  if (event.enter !== undefined) return '<strong>' + escape(nameOf(teams[event.enter][event.mon])) + ' enters!</strong>';
  if (event.faint !== undefined) return '<strong>' + escape(nameOf(teams[event.faint][event.mon])) + ' fainted!</strong>';
  if (event.winner !== undefined) return '<strong>' + (event.winner === 0 ? 'Gym cleared!' : 'The gym leader wins!') + '</strong>';
  const move = MOVES[event.move];
  const feedback = [event.crit ? 'Critical!' : '', event.typeMult > 1 ? 'Super effective!' :
    event.typeMult < 1 ? 'Not very effective…' : '', ...event.effects].filter(Boolean).join(' · ');
  return '<strong class="move-banner" style="--type:' + color(move?.type ?? 'Normal') + '">' +
    (move ? theme(move.type).symbol + ' ' + move.name : 'Stunned!') +
    (event.hits > 1 ? ' ×' + event.hits : '') + '</strong>' + (feedback ? '<span>' + escape(feedback) + '</span>' : '');
}

export function badges(run) {
  return '<div class="badges" aria-label="' + run.badges.length + ' of 8 badges">' +
    run.gyms.map((gym, i) => medal(gym.type, i < run.badges.length ? 'earned' : 'locked')).join('') + '</div>';
}

export function victory(run, showElectric) {
  const last = run.log.at(-1);
  const gym = run.gyms[last.gym];
  const confetti = '<div class="confetti" aria-hidden="true">' + Array.from({ length: 14 }, (_, i) =>
    '<i style="--x:' + ((i * 67) % 345) / 4 + '%;--spin:' + (i * 89) + 'deg;--delay:' + (i % 5) * 45 + 'ms"></i>').join('') + '</div>';
  return '<section class="victory">' + confetti + '<div class="victory-medal">' + medal(gym.type, 'earned') + '</div>' +
    header(gymTitle(gym) + ' cleared!', run.badges.length + '/8 badges') + badges(run) +
    (showElectric ? '<p class="unlock">Voltkit unlocked for Free Run!</p>' : '') +
    '<ul class="gains">' + run.team.map((mon, slot) => {
      const before = last.teams[0][slot];
      const current = statsFor(mon);
      const old = statsFor(before);
      const gains = Object.keys(current).map(stat => '+' + (current[stat] - old[stat]) + ' ' +
        (stat === 'hp' ? 'HP' : stat)).join(' · ');
      return '<li>' + art(mon) + '<span><strong>' + escape(nameOf(mon)) + '</strong><small>' + gains + '</small></span><b>+' +
        (mon.level - before.level) + ' Lv.</b></li>';
    }).join('') + '</ul>' + controls(primary('next-route', 'Continue')) + '</section>';
}

export function runOver(run, mvp) {
  const championWon = run.badges.length === GYM_TIERS.length;
  const gym = run.gyms[run.log.at(-1).gym];
  return '<section class="victory"><div class="victory-medal">' + medal(gym.type, championWon ? 'earned' : 'locked') + '</div>' +
    header(championWon ? 'You’re the Champion!' : 'Run over', run.badges.length + '/8 badges · ' +
      (championWon ? 'Champion defeated' : 'Ended at ' + gymTitle(gym))) +
    badges(run) + (mvp ? '<p class="unlock">MVP · ' + escape(nameOf(mvp)) + '</p>' : '') +
    '<div class="result-team">' + run.team.map(mon => '<div>' + art(mon) + '<strong>' + escape(nameOf(mon)) +
      '</strong><small>Lv. ' + mon.level + '</small></div>').join('') + '</div>' +
    controls(run.mode === 'daily' ? primary('share-run', 'Share') : '', secondary('replay', 'Watch final battle'),
      '<div class="split">' + button('start-free', 'New run') + button('home', 'Title') + '</div>') + '</section>';
}

export function novadex(dex) {
  return header('Novadex', Object.keys(dex).length + '/' + Object.keys(SPECIES).length + ' discovered') +
    '<div class="dex-grid">' + Object.values(SPECIES).map(mon => {
      const known = dex[mon.id]?.seen;
      return button('dex-detail', art(mon.id, '', true) + '<strong>' + (known ? mon.name : '???') + '</strong>', {
        data: 'data-species="' + mon.id + '" style="--type:' + color(mon.type) + '"',
        className: known ? 'discovered' : 'unknown', disabled: !known,
      });
    }).join('') + '</div>';
}

export function help() {
  const tips = [
    ['▣', 'Draft one card', 'Two drafts before each gym. Recruit a mon, train a teammate, take an item, or teach a move.'],
    ['≈', 'Play the matchup', 'The next gym’s type is shown in advance. Water moves hit Fire mons for double damage.'],
    ['↕', 'Set your order', 'The first mon fights until it faints. The next mon then enters automatically.'],
    ['✦', 'Equip your items', 'Give each mon one held item. Swap items freely from the Team screen.'],
    ['♛', 'Play the Daily', 'Everyone on the same date starts with the same seed. Share the badges from your first attempt.'],
  ];
  return header('How to play') + '<ol class="help">' + tips.map(([icon, name, copy]) =>
    '<li><span>' + icon + '</span><div><h2>' + name + '</h2><p>' + copy + '</p></div></li>').join('') + '</ol>';
}
