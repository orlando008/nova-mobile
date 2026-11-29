import {
  CONFIG as C, TYPE_CHART, TYPE_NAMES, SPECIES, SPECIES_BY_TYPE, MOVES, ITEMS,
  STARTERS, ELECTRIC_STARTER, GYM_TIERS, LEADERS,
} from './assets/data.mjs';

export function hashString(value) {
  let hash = 2166136261;
  for (const letter of String(value)) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  return hash >>> 0;
}

function randomSource(seed) {
  let state = seed >>> 0;
  return {
    get state() { return state; },
    next() {
      state = (state + 0x6D2B79F5) >>> 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    },
  };
}

function pick(values, rng) {
  return values[Math.floor(rng.next() * values.length)];
}

function sample(values, count, rng) {
  const pool = [...values];
  return Array.from({ length: Math.min(count, values.length) }, () =>
    pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
}

export const typeMultiplier = (attack, defense) => TYPE_CHART[attack]?.[defense] ?? 1;

export function makeMon(species, level, item = null) {
  return { species, level: Math.min(C.maxLevel, level), item, moves: [...SPECIES[species].moves] };
}

export function statsFor(mon) {
  const itemStat = ITEMS[mon.item]?.stat;
  return Object.fromEntries(Object.entries(SPECIES[mon.species].stats).map(([stat, base]) => [
    stat, Math.round(C.statAt(base, mon.level) * (stat === itemStat ? 1 + C.statBoost : 1)),
  ]));
}

export const nameOf = mon => mon.nickname || SPECIES[mon.species].name;
export const matchup = (mon, type) => Math.max(...mon.moves.map(name => typeMultiplier(MOVES[name].type, type)));
const capLevel = (base, gain) => Math.min(C.maxLevel, base + gain);

function combatant(mon) {
  const stats = statsFor(mon);
  return { ...mon, stats, type: SPECIES[mon.species].type, hp: stats.hp, guard: 0, stunned: false, acted: false, usedItem: false };
}

function damageBase(move, attacker, target) {
  const guard = target.stats.guard * (1 + target.guard * C.guardStep);
  const ratio = (attacker.stats.power + 5) / (guard + 5);
  const charm = ITEMS[attacker.item]?.type === move.type ? 1 + C.charmBoost : 1;
  const affinity = attacker.type === move.type ? C.stab : 1;
  return move.power * ratio * C.levelFactor(attacker.level) * affinity * typeMultiplier(move.type, target.type) * charm;
}

function first(move, mon) {
  return move.tag === 'first' || (!mon.acted && mon.item === 'Quick Bell');
}

function chooseMove(mon, target) {
  const score = move => {
    const base = damageBase(move, mon, target);
    const hits = move.tag === 'double' ? 2 : 1;
    const minDamage = Math.max(1, Math.round(base * C.varianceMin));
    const hasSecondWind = target.item === 'Second Wind' && !target.usedItem;
    const hasBerry = target.item === 'Berry' && !target.usedItem && hits === 2;
    const canSurvive = hasSecondWind && (hits === 1 || minDamage < target.hp);
    const berry = hasBerry ? Math.round(target.stats.hp * C.berryHeal) : 0;
    if (!canSurvive && minDamage * hits >= target.hp + berry) {
      return Number.MAX_SAFE_INTEGER - Number(!first(move, mon));
    }
    const health = mon.hp / mon.stats.hp;
    let preference = 1;
    if (move.tag === 'drain' && health < C.drainThreshold) preference += C.drainPreference;
    if (move.tag === 'guard' && health > C.guardThreshold && mon.guard < C.guardMax) preference += C.guardPreference;
    if (move.tag === 'stun' && !target.stunned) preference += C.stunPreference;
    if (move.tag === 'recoil' && health < C.recoilThreshold) preference -= C.recoilPenalty;
    return base * hits * preference;
  };
  const [primary, secondary] = mon.moves.map(name => MOVES[name]);
  return score(secondary) > score(primary) ? secondary : primary;
}

function triggerDamage(target, damage, effect) {
  if (target.item === 'Second Wind' && !target.usedItem && damage >= target.hp) {
    target.usedItem = true;
    target.hp = 1;
    effect('Second Wind held on at 1 HP!');
    return;
  }
  target.hp = Math.max(0, target.hp - damage);
  if (target.item === 'Berry' && !target.usedItem && target.hp > 0 && target.hp < target.stats.hp * C.berryThreshold) {
    const restored = Math.round(target.stats.hp * C.berryHeal);
    target.usedItem = true;
    target.hp = Math.min(target.stats.hp, target.hp + restored);
    effect('Berry restored ' + restored + ' HP!');
  }
}

function useMove(rng, attacker, target, move) {
  const typeMult = typeMultiplier(move.type, target.type);
  const effects = [];
  const effect = message => effects.push(message);
  if (attacker.stunned) {
    attacker.stunned = false;
    return { move: null, damage: 0, hits: 0, crit: false, typeMult: 1, effects: ['Stunned!'] };
  }
  attacker.acted = true;
  let damage = 0;
  let hits = 0;
  let crit = false;
  for (let hit = 0; hit < (move.tag === 'double' ? 2 : 1) && target.hp && attacker.hp; hit++) {
    const chance = C.critChance * (attacker.item === 'Lucky Clover' ? C.cloverBoost : 1);
    const critical = rng.next() < chance;
    const variance = C.varianceMin + rng.next() * (1 - C.varianceMin);
    const amount = Math.max(1, Math.round(damageBase(move, attacker, target) * variance * (critical ? C.critMult : 1)));
    hits++;
    crit ||= critical;
    damage += amount;
    triggerDamage(target, amount, effect);
    if (target.item === 'Spiky Coat') {
      triggerDamage(attacker, Math.round(amount * C.spikyDamage), effect);
      effect('Spiky Coat struck back!');
    }
  }
  if (attacker.hp && move.tag === 'drain') {
    const restored = Math.min(attacker.stats.hp - attacker.hp, Math.round(damage * C.drain));
    attacker.hp += restored;
    if (restored) effect('Recovered ' + restored + ' HP');
  }
  if (attacker.hp && move.tag === 'recoil') {
    const amount = Math.round(damage * C.recoil);
    triggerDamage(attacker, amount, effect);
    if (amount) effect('Recoil −' + amount + ' HP');
  }
  if (attacker.hp && move.tag === 'guard' && attacker.guard < C.guardMax) {
    attacker.guard++;
    effect('Guard rose!');
  }
  if (target.hp && move.tag === 'stun' && rng.next() < C.stunChance) {
    target.stunned = true;
    effect('Target stunned!');
  }
  return { move: move.name, damage, hits, crit, typeMult, effects };
}

export function simulateBattle(teamA, teamB, seed) {
  const rng = randomSource(seed);
  const teams = [teamA.map(combatant), teamB.map(combatant)];
  const events = [];
  const active = [0, 0];
  let turn = 0;
  let capped = 0;
  const fighting = side => active[side] < teams[side].length;
  const enter = side => events.push({ enter: side, mon: active[side] });
  for (const side of [0, 1]) if (fighting(side)) enter(side);
  while (fighting(0) && fighting(1)) {
    const mons = teams.map((team, side) => team[active[side]]);
    let pairingTurn = 0;
    while (mons.every(mon => mon.hp > 0) && pairingTurn < C.turnCap) {
      pairingTurn++;
      turn++;
      const moves = mons.map((mon, side) => chooseMove(mon, mons[1 - side]));
      const priority = Number(first(moves[0], mons[0])) - Number(first(moves[1], mons[1]));
      const speed = mons[0].stats.speed - mons[1].stats.speed;
      const order = (priority || speed || (rng.next() < 0.5 ? 1 : -1)) > 0 ? [0, 1] : [1, 0];
      for (const side of order) {
        if (mons.some(mon => mon.hp === 0)) break;
        const result = useMove(rng, mons[side], mons[1 - side], moves[side]);
        events.push({ t: turn, side, mon: active[side], ...result, hpAfter: mons.map(mon => mon.hp) });
      }
    }
    if (mons.every(mon => mon.hp > 0)) {
      capped++;
      const ratio = mons[0].hp / mons[0].stats.hp - mons[1].hp / mons[1].stats.hp;
      const speed = mons[0].stats.speed - mons[1].stats.speed;
      const loser = (ratio || speed || (rng.next() < 0.5 ? 1 : -1)) > 0 ? 1 : 0;
      mons[loser].hp = 0;
    }
    for (const side of [0, 1]) {
      if (mons[side].hp === 0) events.push({ faint: side, mon: active[side]++ });
    }
    for (const side of [0, 1]) {
      if (mons[side].hp === 0 && fighting(side) && fighting(1 - side)) enter(side);
    }
  }
  // If recoil or a counterattack finishes both teams, the challenger loses the gym.
  const winner = fighting(0) ? 0 : 1;
  events.push({ winner });
  return { winner, events, turns: turn, capped };
}

const counters = type => TYPE_NAMES.filter(candidate => typeMultiplier(candidate, type) > 1);
const allSpecies = Object.values(SPECIES);
const allItems = Object.keys(ITEMS);

function buildGym(type, index, rng, easy) {
  const { count, level, par, items } = GYM_TIERS[index];
  const weaknesses = counters(type);
  const coverage = TYPE_NAMES.filter(candidate => candidate !== type &&
    weaknesses.some(weakness => typeMultiplier(candidate, weakness) > 1));
  const sameType = Math.max(2, Math.round(count * C.gymTypeShare));
  const coverSlots = type === 'Champion' ? [] : sample(Array.from({ length: count - 2 }, (_, i) => i + 1), count - sameType, rng);
  const types = type === 'Champion'
    ? sample(TYPE_NAMES, count, rng)
    : Array.from({ length: count }, (_, i) => coverSlots.includes(i) ? pick(coverage.length ? coverage : TYPE_NAMES, rng) : type);
  const team = [];
  for (const entry of types) {
    const options = SPECIES_BY_TYPE[entry];
    const available = options.filter(species => !team.some(mon => mon.species === species.id));
    team.push(makeMon(pick(available.length ? available : options, rng).id, level));
  }
  if (!easy) {
    const ranked = team.map((mon, slot) => ({ mon, slot })).sort((a, b) => {
      const total = mon => Object.values(statsFor(mon)).reduce((sum, stat) => sum + stat, 0);
      return total(b.mon) - total(a.mon) || b.slot - a.slot;
    });
    for (const { mon } of ranked.slice(0, items)) {
      mon.item = rng.next() < C.gymCharmChance ? SPECIES[mon.species].type + ' Charm' : pick(allItems, rng);
    }
  }
  return { type, leader: LEADERS[type], count, level, par, team };
}

export function newRun({ seed, mode = 'free', date, easy = false, unlocked = [] }) {
  seed = mode === 'free' ? seed >>> 0 : hashString('novamon-daily-' + date);
  easy = mode === 'free' && easy;
  const rng = randomSource(seed);
  const gyms = [...sample(TYPE_NAMES, GYM_TIERS.length - 1, rng), 'Champion'].map((type, index) => buildGym(type, index, rng, easy));
  const additional = mode === 'free' ? [...new Set(unlocked)].filter(id => SPECIES[id] && !STARTERS.includes(id)) : [];
  let starters = [...STARTERS];
  if (additional.some(id => id !== ELECTRIC_STARTER)) {
    const guaranteed = pick(STARTERS, rng);
    starters = [guaranteed, ...sample([...STARTERS, ...additional].filter(id => id !== guaranteed), 2, rng)];
  } else if (additional.includes(ELECTRIC_STARTER)) {
    starters.push(ELECTRIC_STARTER);
  }
  return {
    seed, date, mode, easy, rng: rng.state, starters, gyms, step: 'starter', gymIndex: 0, drafted: 0,
    team: [], items: [], rerolls: C.rerollsPerRun, deal: null, badges: [], log: [], seen: [],
  };
}

function weightedKind(rng) {
  let draw = rng.next();
  for (const [kind, weight] of Object.entries(C.cardWeights)) {
    draw -= weight;
    if (draw < 0) return kind;
  }
  return 'mon';
}

function dealCards(run, rng, avoid = []) {
  const gym = run.gyms[run.gymIndex];
  const recruits = allSpecies.filter(species => !run.team.some(mon => mon.species === species.id));
  const goodMoves = Object.keys(MOVES).filter(name => typeMultiplier(MOVES[name].type, gym.type) > 1);
  const goodRecruits = recruits.filter(species => species.moves.some(name => goodMoves.includes(name)));
  const draw = (kind, counter) => {
    const select = options => {
      const fresh = options.filter(value => !avoid.some(card => card.kind === kind && card.value === value));
      return pick(fresh.length ? fresh : options, rng);
    };
    if (kind === 'mon') return { kind, value: select((counter ? goodRecruits : recruits).map(species => species.id)) };
    if (kind === 'item') {
      const types = counters(gym.type);
      const options = types.length && rng.next() < C.itemCharmChance ? types.map(type => type + ' Charm') : allItems;
      return { kind, value: select(options) };
    }
    if (kind === 'tutor') {
      const primary = pick(goodMoves.length ? goodMoves : Object.keys(MOVES), rng);
      const options = Object.keys(MOVES).filter(name => name !== primary);
      const candidate = name => ({ kind, value: [primary, name].sort() });
      const fresh = options.filter(name => !avoid.some(card =>
        card.kind === kind && card.value.includes(primary) && card.value.includes(name)));
      return candidate(pick(fresh.length ? fresh : options, rng));
    }
    return { kind };
  };
  const cards = [];
  const unavailable = card => [...cards, ...avoid].some(other =>
    other.kind === card.kind && JSON.stringify(other.value) === JSON.stringify(card.value));
  if (run.drafted === 0 && goodMoves.length) {
    if (goodRecruits.length && (run.team.length < 3 || rng.next() < C.counterRecruitChance)) cards.push(draw('mon', true));
    else cards.push(draw('tutor'));
  }
  if (run.team.length < 3 && !cards.some(card => card.kind === 'mon')) cards.push(draw('mon'));
  while (cards.length < C.cardsPerDraft) {
    const card = draw(weightedKind(rng));
    if (!unavailable(card)) cards.push(card);
  }
  const deal = sample(cards, cards.length, rng);
  return { ...run, deal, rng: rng.state };
}

export function pickStarter(run, index) {
  if (run.step !== 'starter' || !run.starters[index]) return run;
  const rng = randomSource(run.rng);
  const starter = run.starters[index];
  const normal = pick(SPECIES_BY_TYPE.Normal, rng).id;
  const bonus = run.easy ? C.easyLevels : 0;
  return dealCards({ ...run, step: 'route',
    team: [makeMon(starter, C.starterLevel + bonus), makeMon(normal, C.freeMonLevel + bonus)],
    seen: [starter, normal],
  }, rng);
}

export function reroll(run) {
  if (run.step !== 'route' || !run.deal || !run.rerolls) return run;
  return dealCards({ ...run, rerolls: run.rerolls - 1 }, randomSource(run.rng), run.deal);
}

export function draft(run, { index, slot, move, replace } = {}) {
  if (run.step !== 'route' || !run.deal) return run;
  const card = run.deal[index];
  if (index !== undefined && !card) return run;
  const team = [...run.team];
  const items = [...run.items];
  const seen = [...run.seen];
  const target = team[slot];
  if (card?.kind === 'mon') {
    const level = run.gyms[run.gymIndex].par + (run.easy ? C.easyLevels : 0);
    const recruit = makeMon(card.value, level);
    if (team.length === C.maxTeam) {
      if (!target) return run;
      if (target.item) items.push(target.item);
      team[slot] = recruit;
    } else {
      team.push(recruit);
    }
    if (!seen.includes(card.value)) seen.push(card.value);
  }
  if (card?.kind === 'item') items.push(card.value);
  if (card?.kind === 'training') {
    if (!target || target.level === C.maxLevel) return run;
    team[slot] = { ...target, level: capLevel(target.level, C.trainingLevels) };
  }
  if (card?.kind === 'tutor') {
    if (!target || !card.value.includes(move) || target.moves.includes(move) || ![0, 1].includes(replace)) return run;
    team[slot] = { ...target, moves: target.moves.map((name, i) => i === replace ? move : name) };
  }
  const drafted = run.drafted + 1;
  const next = { ...run, team, items, seen, drafted, deal: null };
  return drafted === C.draftsPerRoute ? next : dealCards(next, randomSource(run.rng));
}

export function reorder(run, from, to) {
  if (run.step !== 'route' || !run.team[from] || !run.team[to] || from === to) return run;
  const team = [...run.team];
  team.splice(to, 0, ...team.splice(from, 1));
  return { ...run, team };
}

export function rename(run, slot, nickname) {
  if (run.step !== 'route' || !run.team[slot]) return run;
  return { ...run, team: run.team.map((mon, i) => i === slot ? { ...mon, nickname: [...nickname.trim()].slice(0, 20).join('') } : mon) };
}

export function equip(run, slot, { fromSlot, itemIndex } = {}) {
  if (run.step !== 'route' || !run.team[slot] || fromSlot === slot) return run;
  const items = [...run.items];
  const item = fromSlot === undefined ? items[itemIndex] : run.team[fromSlot]?.item;
  if (!item && (fromSlot !== undefined || itemIndex !== undefined)) return run;
  const previous = run.team[slot].item;
  if (fromSlot === undefined) {
    if (item) items.splice(itemIndex, 1);
    if (previous) items.push(previous);
  }
  const team = run.team.map((mon, i) => {
    if (i === slot) return { ...mon, item: item ?? null };
    return i === fromSlot ? { ...mon, item: previous } : mon;
  });
  return { ...run, team, items };
}

export function fightGym(run) {
  if (run.step !== 'route' || run.deal || run.drafted !== C.draftsPerRoute) return { run, battle: null };
  const gym = run.gyms[run.gymIndex];
  const seed = hashString(run.seed + ':' + run.gymIndex);
  const teams = [run.team, gym.team];
  const battle = simulateBattle(...teams, seed);
  const won = battle.winner === 0;
  const team = won ? run.team.map(mon => ({
    ...mon, level: capLevel(mon.level, C.gymLevelGain + (mon.item === "Coach's Whistle" ? C.whistleGain : 0)),
  })) : run.team;
  const badges = won ? [...run.badges, gym.type] : run.badges;
  const log = [...run.log, { gym: run.gymIndex, won, seed, teams }];
  return { run: { ...run, step: 'viewer', team, badges, log }, battle };
}

export function finishViewer(run) {
  if (run.step !== 'viewer') return run;
  const last = run.log.at(-1);
  const step = last.won && run.badges.length < GYM_TIERS.length ? 'victory' : 'over';
  return { ...run, step };
}

export function nextRoute(run) {
  if (run.step !== 'victory') return run;
  return dealCards({ ...run, step: 'route', gymIndex: run.gymIndex + 1, drafted: 0 }, randomSource(run.rng));
}

export function unlockedFromRun(run, existing = []) {
  const unlocked = new Set(existing);
  if (run.badges.length >= C.electricUnlockGym) unlocked.add(ELECTRIC_STARTER);
  if (run.badges.length === GYM_TIERS.length) {
    for (const mon of run.team) {
      const striker = SPECIES_BY_TYPE[SPECIES[mon.species].type].find(species => species.role === 'Striker');
      unlocked.add(striker.id);
    }
  }
  return [...unlocked];
}
