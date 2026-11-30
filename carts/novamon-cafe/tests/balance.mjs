import { CONFIG as C, STARTERS, ROOMS, STATIONS, DISHES, SPECIES, DECOR } from '../assets/data.mjs?v=4';
import {
  advance, catchUp, befriend, buyRoom, newCafe, placeDecor, appealFor, buyDecor, decorAvailable,
  assign, bestFit, staffPosition, setMenu, dishUnlocked, treat, treatAvailability, goldenProgress,
} from '../code.js';

const day = 86400000;
const start = Date.UTC(2026, 0, 1);
const visits = [8, 13, 20].map(hour => hour * 3600000);
const live = 300000;
const step = 15000;
const jobs = ['oven', 'tea', 'espresso', 'garden', 'frost', 'kitchen', 'lounge', 'delivery'];
const maxFriendship = C.friendshipLevels.at(-1);
const args = Object.fromEntries(process.argv.slice(2).map(flag => flag.replace(/^--/, '').split('=')));
const seeds = Number(args.seeds ?? 100);
const days = Number(args.days ?? 42);
const mode = args.mode ?? 'managed';
if (!Number.isSafeInteger(seeds) || seeds < 1 || !Number.isSafeInteger(days) || days < 1 ||
    !['managed', 'hands-off'].includes(mode)) throw new Error('Use --seeds=N --days=N --mode=managed|hands-off');
if (Object.hasOwn(args, 'baseline')) {
  Object.assign(C, { awayPace: 0.5, visitCheck: 45, visitChance: 0.5 });
  Object.assign(C.levelXp, { 4: 900, 9: 12000 });
}

const date = time => new Date(time).toISOString().slice(0, 10);
function calendar(from, to) {
  const marks = [{ at: from, date: date(from) }];
  const midnight = (Math.floor(from / day) + 1) * day;
  if (midnight <= to) marks.push({ at: midnight, date: date(midnight) });
  return marks;
}

function prepareStaff(cafe, needed = new Set()) {
  const staffed = new Set();
  const stations = [...needed, ...jobs.filter(id => !needed.has(id))];
  for (const id of stations) {
    if (!cafe.stations[id]) continue;
    const current = cafe.stations[id].slots[0];
    // Keep a productive worker in place when it has room to gain friendship.
    const rank = mon => {
      const member = cafe.mons[mon];
      const ordinary = member.friendship < maxFriendship;
      const cooking = !['garden', 'delivery'].includes(id);
      return Number(bestFit(mon, id)) * 15 + Number(mon === current) * 8 +
        (cooking && ordinary ? 34 + 20 * member.friendship / maxFriendship : 0) +
        member.energy / 22 - Number(member.resting) * 4;
    };
    const options = Object.keys(cafe.mons).filter(mon => !staffed.has(mon));
    const candidate = options.reduce((best, mon) => !best || rank(mon) > rank(best) ? mon : best, null);
    if (candidate) {
      cafe = assign(cafe, candidate, id, 0);
      staffed.add(candidate);
    }
  }
  return cafe;
}

function offerDishes(cafe) {
  // Use one dependable dish per station. Ingredient-heavy dishes would outpace a new garden.
  for (const [station, info] of Object.entries(cafe.stations)) {
    const options = Object.keys(DISHES).filter(id => DISHES[id].station === station && dishUnlocked(cafe, id));
    const chosen = info.slots.some(Boolean) && (options.find(id => !DISHES[id].ingredients.length) ??
      options.find(id => DISHES[id].ingredients.every(item => cafe.pantry[item] >= 4)));
    for (const id of options) cafe = setMenu(cafe, id, id === chosen);
  }
  return cafe;
}

function needsDecoration(cafe) {
  const needs = {};
  for (const [id, mon] of Object.entries(SPECIES)) {
    if (cafe.mons[id] || cafe.visitors.some(visitor => visitor.mon === id) ||
        !dishUnlocked(cafe, mon.favorite) || !Object.keys(cafe.stations).some(key => bestFit(id, key))) continue;
    (needs[mon.type] ??= []).push(C.visitAt[mon.role]);
  }
  return needs;
}

function decorate(cafe) {
  const needs = needsDecoration(cafe);
  const appeal = appealFor(cafe);
  const useful = Object.entries(needs).filter(([type, levels]) => levels.some(level => appeal[type] < level));
  if (!useful.length) return cafe;
  const thresholds = (type, amount) => (needs[type] ?? []).reduce((sum, goal) => sum + Math.min(1, amount / goal) ** 2, 0);
  let pick;
  for (const [room, existing] of Object.entries(cafe.rooms)) {
    for (const [slot, kind] of ROOMS[room].slots.entries()) {
      const placed = existing.decor[slot];
      const multiplier = type => ROOMS[room].doubled?.includes(type) ? 2 : 1;
      for (const [id, piece] of Object.entries(DECOR)) {
        if (piece.slot !== kind || piece.level > cafe.level || placed === id) continue;
        const held = decorAvailable(cafe, id) > 0;
        if (!held && (piece.reward || piece.price > cafe.coins)) continue;
        const removed = DECOR[placed]?.appeal ?? {};
        const gain = Object.keys(needs).reduce((sum, type) => sum +
          thresholds(type, appeal[type] + ((piece.appeal[type] ?? 0) - (removed[type] ?? 0)) * multiplier(type)) -
          thresholds(type, appeal[type]), 0);
        const score = gain / (held ? 1 : 1 + piece.price / Math.max(160, cafe.coins / 3));
        if (score > (pick?.score ?? 0.025)) pick = { id, room, slot, held, score };
      }
    }
  }
  if (!pick) return cafe;
  const bought = pick.held ? cafe : buyDecor(cafe, pick.id);
  return placeDecor(bought, pick.room, pick.slot, pick.id);
}

function actions(cafe, sessionStart, stepNumber, managed) {
  if (!cafe.tutorial.placed) cafe = placeDecor(cafe, 'ground', 2, C.starterDecor);
  let roomsChanged = false;
  for (const room of Object.keys(ROOMS)) {
    const updated = buyRoom(cafe, room);
    if (updated !== cafe) roomsChanged = true;
    cafe = updated;
  }
  const visitors = cafe.visitors.filter(visitor => !visitor.requested);
  const urgent = new Set(visitors.map(visitor => DISHES[visitor.dish].station).filter(id =>
    !cafe.stations[id]?.slots.some(Boolean)));
  if (managed && cafe.rooms.garden && (sessionStart || roomsChanged || urgent.size)) {
    cafe = prepareStaff(cafe, urgent);
    cafe = offerDishes(cafe);
  }
  for (const visitor of visitors) {
    if (cafe.stations[DISHES[visitor.dish].station]?.slots.some(Boolean)) cafe = befriend(cafe, visitor.id);
  }
  if (managed && stepNumber % 4 === 0 && cafe.tutorial.befriend) {
    if (cafe.rooms.garden) cafe = decorate(cafe);
    const target = Object.keys(cafe.mons).find(mon => cafe.mons[mon].friendship < maxFriendship &&
      staffPosition(cafe, mon) && treatAvailability(cafe, mon).ready);
    if (target) cafe = treat(cafe, target);
  }
  return cafe;
}

function profile(index, maxDays, managed) {
  let cafe = newCafe({ seed: index, starter: STARTERS[index % STARTERS.length], now: start + visits[0], date: date(start) });
  const results = {};
  let liveCoins = 0;
  let awayCoins = 0;
  function measure(when) {
    const found = goldenProgress(cafe);
    const progress = [
      ['level3', cafe.level >= 3], ['level5', cafe.level >= 5], ['level10', cafe.level >= 10],
      ['mons15', found.mons >= 15], ['mons45', found.mons >= 45], ['friends15', found.friends >= 15],
      ['golden', cafe.golden], ['garden', cafe.rooms.garden],
    ];
    for (const [key, done] of progress) if (done && results[key] === undefined) results[key] = when;
  }
  for (let d = 0; d < maxDays; d++) {
    for (const visit of visits) {
      const at = start + day * d + visit;
      const returning = catchUp(cafe, at, calendar(cafe.clock, at));
      if (returning.summary) awayCoins += returning.summary.coins;
      cafe = returning.cafe;
      const before = cafe.records.coins;
      measure(d + 1);
      for (let offset = 0; offset < live; offset += step) {
        cafe = actions(cafe, offset === 0, offset / step, managed);
        cafe = advance(cafe, at + offset + step, [{ at, date: date(at) }]);
        measure(d + 1);
        if (d === 0 && visit === visits[0] && cafe.rooms.garden && results.gardenSeconds === undefined) {
          results.gardenSeconds = (offset + step) / 1000;
        }
      }
      liveCoins += cafe.records.coins - before;
    }
    if (d === 13) {
      // Compare the same café over two windows on the same Daily Special.
      const sameDay = [{ at: cafe.clock, date: date(cafe.clock) }];
      const liveWindow = advance(cafe, cafe.clock + live, sameDay).records.coins - cafe.records.coins;
      const awayWindow = catchUp(cafe, cafe.clock + 8 * 3600000, sameDay).summary.coins;
      if (liveWindow) results.awayRatio = awayWindow / liveWindow;
      const assigned = Object.values(cafe.stations).map(station => station.slots.filter(Boolean).length);
      if (assigned.some(Boolean)) results.staffConcentration = Math.max(...assigned) / assigned.reduce((sum, count) => sum + count, 0);
      results.smiles = cafe.smiles.length ? cafe.smiles.filter(Boolean).length / cafe.smiles.length : 0;
    }
    if (d >= 13 && cafe.golden) break;
  }
  return {
    ...results, finalLevel: cafe.level, finalMons: Object.keys(cafe.mons).length, finalFriends: goldenProgress(cafe).friends,
    awayShare: awayCoins + liveCoins ? awayCoins / (awayCoins + liveCoins) : 0,
  };
}

const samples = Array.from({ length: seeds }, (_, seed) => profile(seed, days, mode === 'managed'));
const metrics = Object.fromEntries([...new Set(samples.flatMap(Object.keys))].map(key => {
  const ordered = samples.map(value => value[key]).filter(value => value !== undefined).sort((a, b) => a - b);
  return [key, { measured: ordered.length, median: ordered[Math.floor(ordered.length / 2)], min: ordered[0], max: ordered.at(-1) }];
}));
console.log(JSON.stringify({ seeds, days, mode, awayPace: C.awayPace, metrics }, null, 2));
