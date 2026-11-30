import { CONFIG as C, SPECIES, SPECIES_BY_TYPE, TYPE_NAMES, MOVES, ITEMS } from '../assets/data.mjs';
import {
  newRun, pickStarter, draft, fightGym, finishViewer, nextRoute, reorder, equip, reroll,
  makeMon, matchup, statsFor, typeMultiplier, hashString, simulateBattle,
} from '../code.js';

const trials = Number(process.argv[2] ?? 1000);

function cardChoices(run, index) {
  const card = run.deal[index];
  if (card.kind === 'item') return [{ index }];
  if (card.kind === 'mon') return run.team.length < C.maxTeam ? [{ index }] : run.team.map((_, slot) => ({ index, slot }));
  if (card.kind === 'training') return run.team.flatMap((mon, slot) => mon.level < C.maxLevel ? [{ index, slot }] : []);
  return run.team.flatMap((mon, slot) => card.value.flatMap(move =>
    mon.moves.includes(move) ? [] : [0, 1].map(replace => ({ index, slot, move, replace }))));
}

function strength(run, strategy) {
  const gym = run.gyms[run.gymIndex];
  const score = run.team.map(mon => {
    const stats = statsFor(mon);
    const species = SPECIES[mon.species];
    const raw = stats.hp + stats.power * 2 + stats.guard + stats.speed;
    if (strategy !== 'Counter') return raw;
    const offense = matchup(mon, gym.type);
    const defense = typeMultiplier(gym.type, species.type);
    const multiplier = 0.88 + 0.17 * offense / Math.max(0.75, defense);
    const coverage = new Set(mon.moves.map(name => MOVES[name].type)).size / 2;
    const power = Math.max(...mon.moves.map(name => MOVES[name].power));
    return raw * multiplier + (coverage + power / 65) * 6;
  }).sort((a, b) => b - a);
  return score.reduce((sum, value, rank) => sum + value * (strategy === 'Counter' ? 1.06 - 0.03 * rank : 1), 0) + run.items.length * 8;
}

function itemUsefulness(mon, item, type) {
  const info = ITEMS[item];
  if (info.type) {
    return mon.moves.reduce((score, name) => {
      const move = MOVES[name];
      return move.type === info.type ? Math.max(score, move.power * typeMultiplier(move.type, type) / 7) : score;
    }, 0);
  }
  return item === "Coach's Whistle" ? 15 : 12;
}

function prepare(run, strategy) {
  if (strategy === 'Random') {
    for (let i = 0; i < run.team.length && run.items.length; i++) {
      if (!run.team[i].item) run = equip(run, i, { itemIndex: 0 });
    }
    return run;
  }
  const gym = run.gyms[run.gymIndex];
  const order = strategy === 'Counter' ? run.team.map((mon, index) => {
    const resistance = typeMultiplier(gym.type, SPECIES[mon.species].type);
    const stats = statsFor(mon);
    const power = Math.max(...mon.moves.map(name => {
      const move = MOVES[name];
      return move.power * (move.tag === 'double' ? 2 : 1) * typeMultiplier(move.type, gym.type);
    }));
    return { index, score: (stats.power + 5) * (power + 20) * (stats.hp + 35) ** 0.45 / Math.max(0.7, resistance) };
  }).sort((a, b) => b.score - a.score) : [];
  const original = [...run.team];
  for (const [to, entry] of order.entries()) run = reorder(run, run.team.indexOf(original[entry.index]), to);
  if (strategy === 'Counter') {
    // Reassign charms and generic held items to their strongest uses each route.
    for (let slot = 0; slot < run.team.length; slot++) {
      if (run.team[slot].item) run = equip(run, slot);
    }
    const pairings = run.team.flatMap((mon, slot) => run.items.map((item, index) => ({
      item, slot, index, score: (itemUsefulness(mon, item, gym.type) - slot * 1.05) * (mon.level + 12),
    }))).sort((a, b) => b.score - a.score);
    const used = new Set();
    for (const pairing of pairings) {
      if (pairing.score <= 0 || run.team[pairing.slot].item || used.has(pairing.index)) continue;
      run = equip(run, pairing.slot, { itemIndex: run.items.indexOf(pairing.item) });
      used.add(pairing.index);
    }
    return run;
  }
  const free = run.team.map((mon, slot) => ({ mon, slot })).filter(({ mon }) => !mon.item);
  for (const { mon, slot } of free) {
    const best = run.items.map((item, i) => ({ i, value: itemUsefulness(mon, item, gym.type) }))
      .sort((a, b) => b.value - a.value)[0];
    if (best?.value > 0) run = equip(run, slot, { itemIndex: best.i });
  }
  return run;
}

function scoutingTeams(gym, gymIndex) {
  const knownAce = gymIndex + 1 >= C.acePreviewGym ? gym.team.at(-1) : null;
  const weaknesses = TYPE_NAMES.filter(type => typeMultiplier(type, gym.type) > 1);
  const covers = TYPE_NAMES.filter(type => type !== gym.type &&
    weaknesses.some(weakness => typeMultiplier(type, weakness) > 1));
  return [0, 1, 2].map(simulation => {
    const knownType = knownAce ? SPECIES[knownAce.species].type : null;
    const mixed = TYPE_NAMES.filter(type => type !== knownType)
      .sort((a, b) => hashString(simulation + a) - hashString(simulation + b));
    return Array.from({ length: gym.count }, (_, slot) => {
      if (knownAce && slot === gym.count - 1) return { ...knownAce, item: null };
      const type = gym.type === 'Champion' ? mixed[slot]
        : slot === 1 && gym.count > 2 && covers.length ? covers[(gymIndex + simulation) % covers.length] : gym.type;
      const choices = SPECIES_BY_TYPE[type];
      return makeMon(choices[(slot + simulation) % choices.length].id, gym.level);
    });
  });
}

function scoutingScore(run, samples) {
  if (!samples.length) return 0;
  const team = prepare(run, 'Counter').team;
  return samples.reduce((score, enemy, index) => {
    const { events, winner } = simulateBattle(team, enemy, hashString('scout' + index));
    const ourFaints = events.filter(event => event.faint === 0).length / team.length;
    const theirFaints = events.filter(event => event.faint === 1).length / enemy.length;
    return score + 15 * (theirFaints - ourFaints) + (winner === 0 ? 6 : 0);
  }, 0);
}

function play(seed, strategy) {
  const init = newRun({ seed });
  const starter = strategy === 'Counter' ? init.starters
    .map((id, i) => ({ i, score: matchup(makeMon(id, C.starterLevel), init.gyms[0].type) }))
    .sort((a, b) => b.score - a.score)[0].i : hashString(seed) % init.starters.length;
  let run = pickStarter(init, starter);
  const lengths = [];
  const pairingLengths = [];
  let caps = 0;
  while (run.step === 'route') {
    const scouts = strategy === 'Counter' ? scoutingTeams(run.gyms[run.gymIndex], run.gymIndex) : [];
    while (run.deal) {
      const byCard = run.deal.map((_, i) => cardChoices(run, i)).filter(choices => choices.length);
      if (strategy === 'Random') {
        const candidates = byCard[hashString(run.rng + 'card') % byCard.length];
        run = draft(run, candidates[hashString(run.rng + 'target') % candidates.length]);
        continue;
      }
      const ranked = byCard.flat().map(choice => {
        const next = draft(run, choice);
        return { choice, score: strength(next, strategy) + scoutingScore(next, scouts) };
      }).sort((a, b) => b.score - a.score);
      const rerollFloor = run.gymIndex === 7 ? 18 : 10;
      if (strategy === 'Counter' && run.rerolls && (run.team.length === C.maxTeam || run.gymIndex === 7) &&
        ranked[0].score - strength(run, strategy) - scoutingScore(run, scouts) < rerollFloor) {
        run = reroll(run);
        continue;
      }
      run = draft(run, ranked[0].choice);
    }
    run = prepare(run, strategy);
    const { run: fought, battle } = fightGym(run);
    lengths.push(battle.turns);
    let turn = 0;
    let lastFaint = 0;
    for (const event of battle.events) {
      if (event.t !== undefined) turn = event.t;
      if (event.faint !== undefined && turn > lastFaint) {
        pairingLengths.push(turn - lastFaint);
        lastFaint = turn;
      }
    }
    caps += battle.capped;
    run = nextRoute(finishViewer(fought));
  }
  return { badges: run.badges.length, lengths, pairingLengths, caps, species: run.team.map(mon => mon.species) };
}

const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const rows = [];
for (const strategy of ['Random', 'Greedy', 'Counter']) {
  const runs = Array.from({ length: trials }, (_, seed) => play(seed + 1000, strategy));
  const wins = runs.filter(run => run.badges === 8);
  const frequency = Object.fromEntries(Object.keys(SPECIES).map(id => [id, wins.filter(run => run.species.includes(id)).length]));
  const [popular, count] = Object.entries(frequency).sort((a, b) => b[1] - a[1])[0];
  rows.push({
    strategy, trials,
    meanBadges: (runs.reduce((sum, run) => sum + run.badges, 0) / trials).toFixed(2),
    champion: (100 * wins.length / trials).toFixed(1) + '%',
    medianGymTurns: median(runs.flatMap(run => run.lengths)),
    medianPairingTurns: median(runs.flatMap(run => run.pairingLengths)),
    caps: runs.reduce((sum, run) => sum + run.caps, 0),
    mostCommonWinner: wins.length ? popular + ' ' + (100 * count / wins.length).toFixed(1) + '%' : '—',
  });
}
console.table(rows);
