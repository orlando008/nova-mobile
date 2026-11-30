import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_STATS, CONFIG as C, GYM_TIERS, ITEMS, MOVES, SPECIES, TYPE_NAMES,
} from '../carts/novamon/assets/data.mjs';
import {
  draft, equip, fightGym, finishViewer, hashString, makeMon, matchup, newRun, nextRoute, pickStarter,
  reorder, reroll, simulateBattle, statsFor, typeMultiplier,
} from '../carts/novamon/code.js';
import { defaultSave, migrateSave, recordBattle, recordDex, shareText } from '../play/novamon/save.mjs';

const abilities = [
  'Normal//Rock/Ghost', 'Fire/Grass Ice Bug/Fire Water Rock Dragon',
  'Water/Fire Ground Rock/Water Grass Dragon', 'Electric/Water Flying/Electric Grass Dragon/Ground',
  'Grass/Water Ground Rock/Fire Grass Poison Flying Bug Dragon', 'Ice/Grass Ground Flying Dragon/Fire Water Ice',
  'Fighting/Normal Ice Rock/Poison Flying Psychic Bug/Ghost', 'Poison/Grass/Poison Ground Rock Ghost',
  'Ground/Fire Electric Poison Rock/Grass Bug/Flying', 'Flying/Grass Fighting Bug/Electric Rock',
  'Psychic/Fighting Poison/Psychic', 'Bug/Grass Psychic/Fire Fighting Poison Flying Ghost',
  'Rock/Fire Ice Flying Bug/Fighting Ground', 'Ghost/Psychic Ghost//Normal', 'Dragon/Dragon/',
];

test('type chart agrees with the spec for all 225 move matchups', () => {
  for (const row of abilities) {
    const [type, strong, weak, resist = ''] = row.split('/');
    for (const target of TYPE_NAMES) {
      const value = strong.split(' ').includes(target) ? 2 : weak.split(' ').includes(target) ? .5
        : resist.split(' ').includes(target) ? .25 : 1;
      assert.equal(typeMultiplier(type, target), value, type + ' → ' + target);
    }
  }
});

test('all 45 species have a valid type, two distinct moves, and the correct stat budget', () => {
  for (const type of TYPE_NAMES) assert.equal(Object.values(SPECIES).filter(mon => mon.type === type).length, 3);
  for (const mon of Object.values(SPECIES)) {
    assert.ok(TYPE_NAMES.includes(mon.type));
    assert.equal(new Set(mon.moves).size, 2);
    assert.ok(mon.moves.every(name => MOVES[name]), mon.name);
    const base = BASE_STATS[mon.role];
    const sum = values => Object.values(values).reduce((total, value) => total + value, 0);
    assert.ok(Math.abs(sum(mon.stats) - sum(base)) <= 3);
    for (const [stat, value] of Object.entries(mon.stats)) assert.ok(Math.abs(value - base[stat]) <= 2);
  }
});

test('fixed battle is repeatable and damage floors at one', () => {
  const a = [makeMon('tidal', 3)];
  const b = [makeMon('embercub', 3)];
  const battle = simulateBattle(a, b, 81);
  assert.deepEqual(battle, simulateBattle(a, b, 81));
  const tide = battle.events.find(event => event.move === 'Tide Pulse');
  assert.equal(tide.damage, 26);
  assert.equal(tide.typeMult, 2);
  assert.equal(battle.winner, 0);
  const low = { ...makeMon('woolbara', 1, 'Quick Bell'), moves: ['Tackle', 'Tackle'] };
  const high = { ...makeMon('quiltspecter', 30), moves: ['Tackle', 'Tackle'] };
  const result = simulateBattle([low], [high], 3);
  assert.equal(result.events.find(event => event.side === 0).damage, 1);
});

const fixedMove = (id, level, name, item) => ({ ...makeMon(id, level, item), moves: [name, name] });

test('priority beats speed and Quick Bell activates only for the first move', () => {
  const swift = fixedMove('ribbonhop', 4, 'Tackle');
  const slow = fixedMove('woolbara', 4, 'Tackle', 'Quick Bell');
  const testOrder = simulateBattle([slow], [swift], 19).events;
  assert.equal(testOrder.find(event => event.t === 1).side, 0);
  assert.equal(testOrder.find(event => event.t === 2).side, 1);
  const priority = fixedMove('woolbara', 4, 'Quick Jab');
  assert.equal(simulateBattle([priority], [swift], 19).events.find(event => event.t === 1).side, 0);
});

test('Second Wind and Berry trigger only once and Spiky Coat returns damage', () => {
  const attacker = fixedMove('tidal', 4, 'Tide Pulse');
  const defend = item => fixedMove('cindrake', 4, 'Ember Fang', item);
  const journal = item => simulateBattle([attacker], [defend(item)], 42).events;
  const effects = item => journal(item).flatMap(event => event.effects ?? []);
  assert.equal(effects('Second Wind').filter(effect => effect.startsWith('Second Wind')).length, 1);
  assert.equal(effects('Berry').filter(effect => effect.startsWith('Berry')).length, 1);
  const spiky = journal('Spiky Coat').find(event => event.side === 0);
  assert.ok(spiky.effects.includes('Spiky Coat struck back!'));
  const first = journal(null).find(event => event.side === 0);
  assert.equal(first.hpAfter[0] - spiky.hpAfter[0], Math.round(spiky.damage * C.spikyDamage));
});

test('10,000 random battles terminate within the pairing cap', () => {
  const ids = Object.keys(SPECIES);
  const items = [null, ...Object.keys(ITEMS)];
  function team(seed) {
    const count = 1 + hashString(seed) % C.maxTeam;
    return Array.from({ length: count }, (_, i) => {
      const key = seed + ':' + i;
      return makeMon(ids[hashString(key) % ids.length], 1 + hashString('L' + key) % C.maxLevel,
        items[hashString('I' + key) % items.length]);
    });
  }
  for (let seed = 0; seed < 10000; seed++) {
    const a = team(seed + 'a');
    const b = team(seed + 'b');
    const battle = simulateBattle(a, b, seed);
    assert.ok([0, 1].includes(battle.winner));
    assert.equal(battle.events.at(-1).winner, battle.winner);
    assert.ok(battle.turns <= (a.length + b.length - 1) * C.turnCap);
  }
});

test('daily and practice use the same underlying run regardless of Free Run unlocks and settings', () => {
  const date = '2026-11-30';
  const daily = newRun({ mode: 'daily', date });
  const other = newRun({ mode: 'daily', date, unlocked: ['voltkit', 'frostfox'], seed: 19, easy: true });
  assert.deepEqual(daily, other);
  assert.deepEqual({ ...newRun({ mode: 'practice', date }), mode: 'daily' }, daily);
  assert.deepEqual(pickStarter(daily, 1), pickStarter(other, 1));
  assert.equal(new Set(daily.gyms.slice(0, -1).map(gym => gym.type)).size, 7);
  assert.equal(new Set(daily.gyms.at(-1).team.map(mon => SPECIES[mon.species].type)).size, 6);
});

test('drafts have no repeats; early teams get a mon and the first draft offers a counter', () => {
  for (let seed = 0; seed < 150; seed++) {
    const run = pickStarter(newRun({ seed, easy: true }), seed % 3);
    const verify = (state, first) => {
      const type = state.gyms[state.gymIndex].type;
      assert.equal(new Set(state.deal.map(card => JSON.stringify(card))).size, C.cardsPerDraft);
      if (state.team.length < 3) assert.ok(state.deal.some(card => card.kind === 'mon'));
      if (!first || type === 'Champion') return;
      assert.ok(state.deal.some(card => card.kind === 'mon' ? matchup(makeMon(card.value, 3), type) > 1 :
        card.kind === 'tutor' && card.value.some(move => typeMultiplier(MOVES[move].type, type) > 1)));
    };
    verify(run, true);
    verify(reroll(run), true);
    verify(draft(run), false);
  }
});

test('team order, item changes, and a full roster release preserve inventory', () => {
  const run = pickStarter(newRun({ seed: 5 }), 0);
  const withBag = { ...run, items: ['Quick Bell', 'Berry'] };
  const first = equip(withBag, 0, { itemIndex: 0 });
  const second = equip(first, 1, { itemIndex: 0 });
  const swapped = equip(second, 0, { fromSlot: 1 });
  assert.deepEqual(swapped.team.map(mon => mon.item), ['Berry', 'Quick Bell']);
  assert.deepEqual(reorder(swapped, 0, 1).team.map(mon => mon.item), ['Quick Bell', 'Berry']);
  const full = { ...swapped, team: [...swapped.team, ...['tidal', 'mosshell', 'voltkit', 'cragcap'].map(id => makeMon(id, 3))],
    deal: [{ kind: 'mon', value: 'pyrrot' }] };
  assert.equal(draft(full, { index: 0 }), full);
  const released = draft(full, { index: 0, slot: 0 });
  assert.equal(released.team[0].species, 'pyrrot');
  assert.deepEqual(released.items, ['Berry']);
  assert.equal(released.team.length, C.maxTeam);
});

test('JSON save preserves the recorded result across reloads, and old saves get defaults', () => {
  const date = '2026-11-30';
  const play = () => {
    const run = draft(draft(pickStarter(newRun({ mode: 'daily', date }), 0)));
    return fightGym(run);
  };
  const first = play();
  assert.deepEqual(first, play());
  assert.equal(hashString(JSON.stringify(first.run)), hashString(JSON.stringify(play().run)));
  const save = { ...defaultSave(), run: first.run };
  recordDex(save, first.run);
  recordBattle(save, first.run);
  const restored = migrateSave(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(restored, save);
  const [last] = restored.run.log;
  assert.deepEqual(simulateBattle(...last.teams, last.seed), first.battle);
  assert.equal(fightGym(restored.run).battle, null);
  assert.equal(finishViewer(restored.run).step, last.won ? 'victory' : 'over');
  assert.deepEqual(migrateSave({ format: 1 }), defaultSave());
  const share = shareText(restored.run);
  assert.ok(share.startsWith('Novamon Daily ' + date + '  '));
});

test('a prepared team can progress through all eight gym screens', () => {
  let run = pickStarter(newRun({ seed: 169, easy: true }), 0);
  while (run.step === 'route') {
    run = draft(draft(run));
    const team = ['tidal', 'pouchpunch', 'voltkit', 'frostfox', 'globfrog', 'ridgewyrm'].map(id => makeMon(id, C.maxLevel));
    const result = fightGym({ ...run, team });
    assert.equal(result.battle.winner, 0);
    run = nextRoute(finishViewer(result.run));
  }
  assert.equal(run.step, 'over');
  assert.equal(run.badges.length, GYM_TIERS.length);
  assert.equal(run.badges.at(-1), 'Champion');
  assert.equal(statsFor(run.team[0]).hp, statsFor(makeMon('tidal', C.maxLevel)).hp);
});

test('training and tutors apply only the chosen change and respect the level cap', () => {
  const run = pickStarter(newRun({ seed: 273 }), 0);
  const nearCap = { ...run.team[0], level: C.maxLevel - 1 };
  const training = { ...run, team: [nearCap, run.team[1]], deal: [{ kind: 'training' }] };
  const trained = draft(training, { index: 0, slot: 0 });
  assert.equal(trained.team[0].level, C.maxLevel);
  assert.equal(trained.team[1], run.team[1]);
  const tuition = { ...run, deal: [{ kind: 'tutor', value: ['Spark', 'Pincer'] }] };
  const learned = draft(tuition, { index: 0, slot: 0, move: 'Spark', replace: 1 });
  assert.deepEqual(learned.team[0].moves, [nearCap.moves[0], 'Spark']);
  assert.equal(draft(tuition, { index: 0, slot: 0, move: 'Tackle', replace: 1 }), tuition);
});
