import { CONFIG as C, STARTERS, STATIONS, ROOMS, DISHES, DECOR, DAILY_DECOR, GOLDEN_SIGN, SPECIES, TYPES, TOWNSFOLK } from './assets/data.mjs?v=4';

const copy = state => structuredClone(state);
const maximumEnergy = 100;
const clampEnergy = value => Math.max(0, Math.min(maximumEnergy, value));

function random(cafe) {
  cafe.rng = (cafe.rng + 0x6D2B79F5) >>> 0;
  let n = Math.imul(cafe.rng ^ (cafe.rng >>> 15), cafe.rng | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

function pick(cafe, values) {
  return values[Math.floor(random(cafe) * values.length)];
}

function weighted(cafe, values, weight) {
  let cursor = random(cafe) * values.reduce((sum, value) => sum + weight(value), 0);
  return values.find(value => (cursor -= weight(value)) < 0) ?? values.at(-1);
}

function makeRoom(id) {
  return { decor: ROOMS[id].slots.map(() => null) };
}

function makeStation() {
  return { tier: 1, slots: [null] };
}

function makeMon(id) {
  return { nickname: SPECIES[id].name, energy: maximumEnergy, resting: false, garden: 0, crop: 'berry', dishes: 0, friendship: 0, lastTreat: null };
}

export function newCafe({ seed, starter, now = 0, date }) {
  if (!STARTERS.includes(starter)) throw new RangeError('Choose a café starter');
  const stations = { oven: makeStation(), tea: makeStation() };
  const assignment = starter === 'embercub' ? 'oven' : 'tea';
  stations[assignment].slots[0] = starter;
  const cafe = {
    seed: seed >>> 0, rng: seed >>> 0, clock: now, clockRemainder: 0, elapsed: 0, id: 0,
    coins: C.starterCoins, xp: 0, level: 1, smiles: [], rooms: { ground: makeRoom('ground') },
    stations, mons: { [starter]: makeMon(starter) }, orders: [], customers: [], visitors: [],
    pantry: { berry: 0, herb: 0 }, batches: {}, decor: { [C.starterDecor]: 1 },
    menu: { [assignment === 'oven' ? 'ember-bun' : 'leaf-tea']: true },
    nextCustomer: 1, nextVisitor: C.visitCheck, tutorial: { served: false, placed: false, befriend: false, invited: false },
    records: { served: 0, coins: 0, dishes: 0, left: 0, bestSmiles: 0, dailies: 0, dailyStreak: 0, lastDailyDate: null },
    dishesMade: {}, grown: { berry: 0, herb: 0 }, nightStart: null, daily: null, golden: false,
  };
  startSpecial(cafe, date);
  return cafe;
}

export function resumeClock(cafe, now) {
  return now > cafe.clock ? { ...cafe, clock: now } : cafe;
}

export function isNight(cafe) {
  return cafe.nightStart != null && (cafe.elapsed - cafe.nightStart) % (C.dayLength + C.nightLength) >= C.dayLength;
}

export function untilLightChange(cafe) {
  if (cafe.nightStart == null) return null;
  const position = (cafe.elapsed - cafe.nightStart) % (C.dayLength + C.nightLength);
  return (position < C.dayLength ? C.dayLength : C.dayLength + C.nightLength) - position;
}

export function friendshipLevel(mon) {
  return C.friendshipLevels.filter(threshold => (mon.friendship ?? 0) >= threshold).length;
}

const signatureKey = mon => 'signature-' + mon;

export function dishInfo(cafe, id) {
  if (DISHES[id]) return DISHES[id];
  if (!id.startsWith('signature-')) return null;
  const mon = id.slice('signature-'.length);
  const member = cafe.mons[mon];
  if (!member || friendshipLevel(member) < C.signatureLevel) return null;
  const original = DISHES[SPECIES[mon].favorite];
  return { ...original, name: member.nickname + '’s ' + original.name, price: Math.round(original.price * C.signaturePrice), chef: mon };
}

export function menuDishes(cafe) {
  return [...Object.keys(DISHES), ...Object.keys(cafe.mons).filter(id =>
    friendshipLevel(cafe.mons[id]) >= C.signatureLevel).map(signatureKey)];
}

export function dishUnlocked(cafe, id) {
  const dish = dishInfo(cafe, id);
  return Boolean(dish && cafe.level >= dish.level && cafe.stations[dish.station]);
}

const dishServingNow = (cafe, id) => dishUnlocked(cafe, id) && (!dishInfo(cafe, id).night || isNight(cafe));

export function staffPosition(cafe, monId) {
  for (const [station, room] of Object.entries(cafe.stations)) {
    const slot = room.slots.indexOf(monId);
    if (slot !== -1) return { station, slot };
  }
  return null;
}

export function bestFit(monId, station) {
  return STATIONS[station]?.types.includes(SPECIES[monId]?.type) ?? false;
}

export function workSpeed(cafe, monId, station, rushed = false) {
  const mon = cafe.mons[monId];
  const style = C.styles[SPECIES[monId].style];
  const fit = bestFit(monId, station) ? C.fitBest : C.fitOther;
  const tier = 1 + (cafe.stations[station].tier - 1) * C.tierSpeed;
  const rest = mon.energy < C.tiredAt ? C.tiredSpeed : 1;
  const friendship = 1 + (friendshipLevel(mon) - 1) * C.friendshipSpeed;
  return fit * (style.speed ?? 1) * tier * rest * friendship * (rushed ? C.rushSpeed : 1);
}

export function appealFor(cafe) {
  const appeal = Object.fromEntries(TYPES.map(type => [type, 0]));
  for (const mon of Object.keys(cafe.mons)) appeal[SPECIES[mon].type]++;
  for (const station of Object.keys(cafe.stations)) {
    for (const type of STATIONS[station].types) appeal[type] += 2;
  }
  for (const [id, room] of Object.entries(cafe.rooms)) {
    for (const placed of room.decor) {
      if (!placed) continue;
      for (const [type, value] of Object.entries(DECOR[placed].appeal)) {
        appeal[type] += value * (ROOMS[id].doubled?.includes(type) ? 2 : 1);
      }
    }
  }
  return appeal;
}

const appealSum = cafe => Object.values(appealFor(cafe)).reduce((sum, value) => sum + value, 0);
const tableCount = cafe => Object.keys(cafe.rooms).reduce((count, room) => count + ROOMS[room].tables, 0);
export const restSeats = cafe => C.staffSeats[cafe.level - 1] +
  Object.keys(cafe.rooms).reduce((extra, id) => extra + (ROOMS[id].staffSeats ?? 0), 0);
const staff = (cafe, station) => cafe.stations[station]?.slots.filter(Boolean) ?? [];
const nightTypes = new Set(STATIONS.lounge.types);
const hasChef = (cafe, dish) => staff(cafe, dish.station).some(id => !dish.chef || dish.chef === id);

function enableFirstDish(cafe, station) {
  const basic = Object.keys(DISHES).find(id =>
    DISHES[id].station === station && !DISHES[id].ingredients.length && dishUnlocked(cafe, id));
  if (basic && !(basic in cafe.menu)) cafe.menu[basic] = true;
}

function dateSeed(date) {
  let hash = 2166136261;
  for (const char of 'novamon-cafe-daily-' + date) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function startSpecial(cafe, date) {
  if (!date || cafe.daily?.date >= date) return;
  const state = { rng: dateSeed(date) };
  const unlocked = Object.keys(DISHES).filter(id => dishUnlocked(cafe, id) &&
    (staff(cafe, 'garden').length || DISHES[id].ingredients.every(ingredient => cafe.pantry[ingredient] > 0)));
  const assigned = unlocked.filter(id => hasChef(cafe, DISHES[id]));
  const dish = pick(state, assigned.length ? assigned : unlocked);
  const types = [...new Set(Object.keys(cafe.mons).map(mon => SPECIES[mon].type))].sort();
  cafe.daily = { date, dish, type: pick(state, types), count: 0, done: false, reward: null };
}

function previousDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  const y = month === 1 && day === 1 ? year - 1 : year;
  const m = day > 1 ? month : month === 1 ? 12 : month - 1;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const length = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  return [y, String(m).padStart(2, '0'), String(day > 1 ? day - 1 : length).padStart(2, '0')].join('-');
}

function creditSpecial(cafe, customer) {
  const daily = cafe.daily;
  if (!daily || daily.done) return;
  const served = (customer.dishes ?? []).filter(([dish, type]) => dish === daily.dish && type === daily.type).length;
  daily.count = Math.min(C.dailyCount, daily.count + served);
  if (daily.count < C.dailyCount) return;
  daily.done = true;
  const options = DAILY_DECOR.filter(id => !cafe.decor[id]);
  if (options.length) {
    daily.reward = pick({ rng: dateSeed(daily.date) }, options);
    cafe.decor[daily.reward] = 1;
  } else {
    daily.reward = C.dailyFallbackCoins;
    cafe.coins += daily.reward;
    cafe.records.coins += daily.reward;
  }
  cafe.records.dailies++;
  cafe.records.dailyStreak = cafe.records.lastDailyDate === previousDate(daily.date) ? cafe.records.dailyStreak + 1 : 1;
  cafe.records.lastDailyDate = daily.date;
}

export function goldenProgress(cafe) {
  return {
    level: cafe.level,
    mons: Object.keys(cafe.mons).length,
    friends: Object.values(cafe.mons).filter(mon => (mon.friendship ?? 0) >= C.friendshipLevels.at(-1)).length,
  };
}

function awardGolden(cafe) {
  if (cafe.golden || cafe.level < C.levelXp.length || Object.keys(cafe.mons).length < Object.keys(SPECIES).length) return;
  if (goldenProgress(cafe).friends < C.goldenFriends) return;
  cafe.golden = true;
  cafe.decor[GOLDEN_SIGN] = 1;
}

function releaseWork(cafe, mon) {
  for (const order of cafe.orders) if (order.worker === mon) order.worker = null;
  for (const customer of cafe.customers) if (customer.courier === mon) customer.courier = null;
}

export function assign(cafe, mon, station, slot) {
  if (!cafe.mons[mon] || (station !== null && !cafe.stations[station])) return cafe;
  const from = staffPosition(cafe, mon);
  if (station !== null && slot === undefined) slot = cafe.stations[station].slots.indexOf(null);
  if (station !== null && !(Number.isInteger(slot) && slot >= 0 && slot < cafe.stations[station].slots.length)) return cafe;
  if (from?.station === station && from.slot === slot) return cafe;
  if (!from && station === null) return cafe;
  const next = copy(cafe);
  const replaced = station === null ? null : next.stations[station].slots[slot];
  releaseWork(next, mon);
  if (replaced) releaseWork(next, replaced);
  if (from) next.stations[from.station].slots[from.slot] = replaced;
  if (station !== null) {
    next.stations[station].slots[slot] = mon;
    enableFirstDish(next, station);
  }
  return next;
}

export function rest(cafe, mon) {
  const member = cafe.mons[mon];
  if (!member || member.resting || member.energy >= C.restedAt) return cafe;
  if (Object.values(cafe.mons).filter(n => n.resting).length >= restSeats(cafe)) return cafe;
  const next = copy(cafe);
  releaseWork(next, mon);
  next.mons[mon].resting = true;
  return next;
}

export function rename(cafe, mon, name) {
  const nickname = [...name.trim()].slice(0, 20).join('');
  if (!cafe.mons[mon] || !nickname || nickname === cafe.mons[mon].nickname) return cafe;
  return { ...cafe, mons: { ...cafe.mons, [mon]: { ...cafe.mons[mon], nickname } } };
}

export function buyRoom(cafe, room) {
  const spec = ROOMS[room];
  if (!spec || cafe.rooms[room] || cafe.level < spec.level || cafe.coins < spec.cost) return cafe;
  const next = copy(cafe);
  next.coins -= spec.cost;
  next.rooms[room] = makeRoom(room);
  for (const station of spec.stations) next.stations[station] = makeStation();
  return next;
}

export function upgradeCost(cafe, station) {
  const current = cafe.stations[station];
  if (!current || current.tier >= C.tierCost.length) return null;
  return (ROOMS[STATIONS[station].room].cost || C.baseRoomValue) * C.tierCost[current.tier];
}

export function upgradeStation(cafe, station) {
  const cost = upgradeCost(cafe, station);
  if (cost === null || cafe.coins < cost) return cafe;
  const next = copy(cafe);
  next.coins -= cost;
  next.stations[station].tier++;
  next.stations[station].slots.push(null);
  return next;
}

export function decorAvailable(cafe, id) {
  const displayed = Object.values(cafe.rooms).reduce((count, room) => count + room.decor.filter(item => item === id).length, 0);
  return (cafe.decor[id] ?? 0) - displayed;
}

export function buyDecor(cafe, id) {
  const piece = DECOR[id];
  if (!piece || piece.reward || cafe.level < piece.level || cafe.coins < piece.price) return cafe;
  return { ...cafe, coins: cafe.coins - piece.price, decor: { ...cafe.decor, [id]: (cafe.decor[id] ?? 0) + 1 } };
}

export function placeDecor(cafe, room, slot, id) {
  const placed = cafe.rooms[room]?.decor;
  const kind = ROOMS[room]?.slots[slot];
  if (!placed || !kind || placed[slot] === id || (id !== null && (DECOR[id]?.slot !== kind || decorAvailable(cafe, id) < 1))) return cafe;
  const next = copy(cafe);
  next.rooms[room].decor[slot] = id;
  if (id) next.tutorial.placed = true;
  return next;
}

export function setMenu(cafe, dish, on) {
  if (!dishUnlocked(cafe, dish) || Boolean(cafe.menu[dish]) === on) return cafe;
  return { ...cafe, menu: { ...cafe.menu, [dish]: on } };
}

export function rush(cafe, orderId) {
  const order = cafe.orders.find(entry => entry.id === orderId);
  if (!order || order.rushed) return cafe;
  const next = copy(cafe);
  const at = next.orders.findIndex(entry => entry.id === orderId);
  const [job] = next.orders.splice(at, 1);
  job.rushed = true;
  next.orders.unshift(job);
  return next;
}

function orderDish(cafe, dish, owner, ownerId) {
  const order = {
    id: ++cafe.id, dish, [owner]: ownerId, remaining: dishInfo(cafe, dish).time,
    worker: null, rushed: false, prepared: false,
  };
  if (owner !== 'customer') cafe.orders.unshift(order);
  else cafe.orders.push(order);
}

export function befriend(cafe, visitorId) {
  const visitor = cafe.visitors.find(entry => entry.id === visitorId);
  if (!visitor || visitor.requested || !dishServingNow(cafe, visitor.dish)) return cafe;
  const next = copy(cafe);
  next.visitors.find(entry => entry.id === visitorId).requested = true;
  orderDish(next, visitor.dish, 'visitor', visitorId);
  return next;
}

export function treatAvailability(cafe, mon) {
  const member = cafe.mons[mon];
  if (!member) return { ready: false };
  const dish = SPECIES[mon].favorite;
  const station = DISHES[dish].station;
  if (cafe.orders.some(order => order.treat === mon)) return { ready: false, dish, pending: true };
  const remaining = member.lastTreat == null ? 0 : C.treatCooldown - (cafe.elapsed - member.lastTreat);
  if (remaining > 0) return { ready: false, dish, remaining };
  return { ready: dishServingNow(cafe, dish) && hasChef(cafe, DISHES[dish]), dish, station };
}

export function treat(cafe, mon) {
  const available = treatAvailability(cafe, mon);
  if (!available.ready) return cafe;
  const next = copy(cafe);
  orderDish(next, available.dish, 'treat', mon);
  return next;
}

export function eligibleVisitors(cafe) {
  const appeal = appealFor(cafe);
  return Object.keys(SPECIES).filter(id => {
    const mon = SPECIES[id];
    return !cafe.mons[id] && !cafe.visitors.some(visitor => visitor.mon === id) &&
      appeal[mon.type] >= C.visitAt[mon.role] && dishServingNow(cafe, mon.favorite) &&
      (!nightTypes.has(mon.type) || isNight(cafe)) &&
      Object.keys(cafe.stations).some(station => bestFit(id, station));
  });
}

function hostVisitor(cafe, mon, dish, tutorial = false) {
  cafe.visitors.push({ id: ++cafe.id, mon, dish, at: cafe.elapsed, requested: false, tutorial });
}

function updateVisitors(cafe, away) {
  if (away) {
    for (const visitor of cafe.visitors) visitor.at++;
  } else {
    cafe.visitors = cafe.visitors.filter(v => v.tutorial || v.requested || cafe.elapsed - v.at < C.visitStay);
  }
  if (!cafe.tutorial.invited && cafe.tutorial.placed && cafe.tutorial.served && cafe.elapsed >= C.tutorialVisitorAt) {
    if (!cafe.mons.patchpuff) {
      const dish = staff(cafe, 'oven').length ? 'ember-bun' : 'leaf-tea';
      hostVisitor(cafe, 'patchpuff', dish, true);
    }
    cafe.tutorial.invited = true;
  }
  if (cafe.elapsed < cafe.nextVisitor) return;
  cafe.nextVisitor += C.visitCheck;
  if (!cafe.tutorial.befriend || cafe.visitors.length >= (away ? 1 : C.maxVisitors)) return;
  const eligible = eligibleVisitors(cafe);
  if (eligible.length && random(cafe) < C.visitChance) {
    const chosen = weighted(cafe, eligible, id => 1 / C.visitAt[SPECIES[id].role]);
    hostVisitor(cafe, chosen, SPECIES[chosen].favorite);
  }
}

function enterCustomer(cafe, away) {
  if (cafe.elapsed < cafe.nextCustomer) return;
  const tables = cafe.customers.filter(customer => !customer.group).length < tableCount(cafe);
  const groupTable = cafe.rooms.cellar && !cafe.customers.some(customer => customer.group);
  if (!tables && !groupTable) return;
  const possible = Object.keys(cafe.menu).filter(id =>
    cafe.menu[id] && dishServingNow(cafe, id) && hasChef(cafe, dishInfo(cafe, id)));
  if (!possible.length) return;
  const interval = Math.max(C.arriveMin, C.arriveBase - C.arrivePerAppeal * appealSum(cafe));
  cafe.nextCustomer = cafe.elapsed + Math.max(1, Math.round(interval * (1 + C.jitter * (2 * random(cafe) - 1))));
  const group = Boolean(groupTable && random(cafe) < C.groupChance);
  if (!group && !tables) return;
  const count = group ? 3 : random(cafe) < C.twoDishChance ? 2 : 1;
  const dishes = Array.from({ length: count }, () => weighted(cafe, possible, id => 1 / Math.sqrt(dishInfo(cafe, id).price)));
  const id = ++cafe.id;
  const lounge = isNight(cafe) && staff(cafe, 'lounge').some(id => !cafe.mons[id].resting);
  const patience = C.patience * (lounge ? C.loungePatience : 1) * (away ? C.awayPatience : 1);
  cafe.customers.push({
    id, person: pick(cafe, TOWNSFOLK.map((_, i) => i)), count, remaining: count, group,
    price: dishes.reduce((price, dish) => price + dishInfo(cafe, dish).price, 0),
    expires: cafe.elapsed + patience, toGo: !group && cafe.level >= C.togoFrom && staff(cafe, 'delivery').length > 0 &&
      random(cafe) < C.togoShare, trip: C.tripSeconds, courier: null,
  });
  for (const dish of dishes) orderDish(cafe, dish, 'customer', id);
}

function finishCustomer(cafe, customer, happy) {
  cafe.customers = cafe.customers.filter(entry => entry.id !== customer.id);
  cafe.orders = cafe.orders.filter(entry => entry.customer !== customer.id);
  cafe.smiles.push(happy);
  if (cafe.smiles.length > C.smilesMax) cafe.smiles.shift();
  cafe.records.bestSmiles = Math.max(cafe.records.bestSmiles,
    Math.round(cafe.smiles.filter(Boolean).length * 100 / cafe.smiles.length));
  if (!happy) {
    cafe.records.left++;
    return;
  }
  const tip = Math.min(C.tipMax, C.tipBase + Math.floor(appealSum(cafe) / 10) * C.tipPer10Appeal);
  const coins = Math.round(customer.price * (customer.toGo ? C.togoPay : 1) * (1 + tip));
  cafe.coins += coins;
  cafe.xp += customer.count;
  while (cafe.level < C.levelXp.length && cafe.xp >= C.levelXp[cafe.level]) cafe.level++;
  if (cafe.level >= C.nightFrom && cafe.nightStart == null) cafe.nightStart = cafe.elapsed;
  cafe.records.coins += coins;
  cafe.records.served++;
  creditSpecial(cafe, customer);
  cafe.tutorial.served = true;
}

function workEnergy(cafe, monId) {
  const mon = cafe.mons[monId];
  mon.energy = clampEnergy(mon.energy - C.drainPerMin * (C.styles[SPECIES[monId].style].drain ?? 1) / 60);
}

function recruit(cafe, visitor) {
  if (cafe.mons[visitor.mon]) return;
  cafe.mons[visitor.mon] = makeMon(visitor.mon);
  cafe.visitors = cafe.visitors.filter(entry => entry.id !== visitor.id);
  if (visitor.tutorial) cafe.tutorial.befriend = true;
  const slots = Object.entries(cafe.stations).filter(([, station]) => station.slots.includes(null));
  const chosen = slots.find(([station]) => bestFit(visitor.mon, station)) ?? slots[0];
  if (chosen) {
    const [id, station] = chosen;
    station.slots[station.slots.indexOf(null)] = visitor.mon;
    enableFirstDish(cafe, id);
  }
}

function finishOrder(cafe, order, worker, chef = worker) {
  if (worker) {
    cafe.mons[worker].dishes++;
    cafe.mons[worker].friendship = (cafe.mons[worker].friendship ?? 0) + 1;
    const chance = C.styles[SPECIES[worker].style].double;
    if (order.customer && chance && !cafe.batches[order.dish] && random(cafe) < chance) cafe.batches[order.dish] = { chef: worker };
  }
  cafe.records.dishes++;
  cafe.dishesMade[order.dish] = (cafe.dishesMade[order.dish] ?? 0) + 1;
  cafe.orders = cafe.orders.filter(job => job.id !== order.id);
  if (order.treat) {
    const member = cafe.mons[order.treat];
    member.friendship = (member.friendship ?? 0) + C.treatXp;
    member.energy = maximumEnergy;
    member.resting = false;
    member.lastTreat = cafe.elapsed;
  } else if (order.visitor) {
    const visitor = cafe.visitors.find(entry => entry.id === order.visitor);
    if (visitor) recruit(cafe, visitor);
  } else {
    const customer = cafe.customers.find(entry => entry.id === order.customer);
    if (customer) {
      if (chef) (customer.dishes ??= []).push([order.dish, SPECIES[chef].type]);
      if (--customer.remaining === 0 && !customer.toGo) finishCustomer(cafe, customer, true);
    }
  }
}

export function missingIngredients(cafe, order) {
  if (order.prepared || order.visitor || order.treat || cafe.batches[order.dish]) return [];
  return dishInfo(cafe, order.dish).ingredients.filter(ingredient => cafe.pantry[ingredient] < 1);
}

function cook(cafe, station, monId, away) {
  let order = cafe.orders.find(job => job.worker === monId);
  if (away && order?.treat) {
    order.worker = null;
    order = undefined;
  }
  if (!order) {
    order = cafe.orders.find(job => {
      const dish = dishInfo(cafe, job.dish);
      return !job.worker && dish?.station === station && (!dish.chef || dish.chef === monId) &&
        (!away || !job.treat) && !missingIngredients(cafe, job).length;
    });
    if (!order) return;
    if (!order.prepared && order.customer && cafe.batches[order.dish]) {
      const chef = cafe.batches[order.dish].chef;
      delete cafe.batches[order.dish];
      finishOrder(cafe, order, null, chef);
      return;
    }
    if (!order.prepared && order.customer) {
      for (const ingredient of dishInfo(cafe, order.dish).ingredients) cafe.pantry[ingredient]--;
    }
    order.worker = monId;
    order.prepared = true;
  }
  order.remaining -= workSpeed(cafe, monId, station, order.rushed && !away);
  workEnergy(cafe, monId);
  if (order.remaining <= 0) finishOrder(cafe, order, monId);
}

function grow(cafe, monId) {
  const mon = cafe.mons[monId];
  if (cafe.pantry.berry >= C.pantryMax && cafe.pantry.herb >= C.pantryMax) return;
  mon.garden += workSpeed(cafe, monId, 'garden');
  workEnergy(cafe, monId);
  const length = mon.crop === 'berry' ? C.berrySeconds : C.herbSeconds;
  if (mon.garden < length) return;
  if (cafe.pantry[mon.crop] < C.pantryMax) {
    cafe.pantry[mon.crop]++;
    cafe.grown[mon.crop]++;
  }
  mon.garden -= length;
  mon.crop = mon.crop === 'berry' ? 'herb' : 'berry';
}

function deliver(cafe, monId) {
  const customer = cafe.customers.find(entry => entry.courier === monId) ??
    cafe.customers.find(entry => entry.toGo && !entry.remaining && !entry.courier);
  if (!customer) return;
  customer.courier = monId;
  customer.trip -= workSpeed(cafe, monId, 'delivery');
  workEnergy(cafe, monId);
  if (customer.trip <= 0) finishCustomer(cafe, customer, true);
}

function updateStaff(cafe, away) {
  let resting = 0;
  for (const mon of Object.values(cafe.mons)) {
    if (!mon.resting) continue;
    mon.energy = clampEnergy(mon.energy + C.restPerMin / 60);
    mon.resting = mon.energy < C.restedAt;
    if (mon.resting) resting++;
  }
  for (const station of Object.keys(cafe.stations)) {
    for (const monId of staff(cafe, station)) {
      const mon = cafe.mons[monId];
      if (mon.resting) continue;
      if (mon.energy < C.tiredAt && resting < restSeats(cafe)) {
        releaseWork(cafe, monId);
        mon.resting = true;
        resting++;
      } else if (station === 'garden') grow(cafe, monId);
      else if (station === 'delivery') deliver(cafe, monId);
      else cook(cafe, station, monId, away);
    }
  }
}

function simulate(cafe, milliseconds, away = false, beforeMidnight = false) {
  const total = milliseconds + cafe.clockRemainder;
  const seconds = Math.floor(total / 1000) - Number(beforeMidnight && total > 0 && total % 1000 === 0);
  cafe.clockRemainder = total - seconds * 1000;
  for (let second = 0; second < seconds; second++) {
    cafe.elapsed++;
    enterCustomer(cafe, away);
    updateStaff(cafe, away);
    updateVisitors(cafe, away);
    for (const customer of [...cafe.customers]) {
      if (customer.expires <= cafe.elapsed) finishCustomer(cafe, customer, false);
    }
  }
}

// The viewport supplies local-date changes. Simulation segments may run at different wall-clock rates.
function advanceSegment(cafe, now, calendar, rate = 1, away = false) {
  let at = cafe.clock;
  const startingDate = calendar.findLast(day => day.at <= at)?.date;
  startSpecial(cafe, startingDate);
  for (const day of calendar) {
    if (day.at <= at || day.at > now) continue;
    simulate(cafe, (day.at - at) * rate, away, true);
    at = day.at;
    startSpecial(cafe, day.date);
  }
  simulate(cafe, (now - at) * rate, away);
  cafe.clock = now;
  awardGolden(cafe);
}

export function advance(cafe, now, calendar = []) {
  if (now < cafe.clock) return cafe;
  if (now === cafe.clock && (!calendar.length || cafe.daily?.date === calendar.at(-1).date)) return cafe;
  const next = copy(cafe);
  advanceSegment(next, now, calendar);
  return next;
}

export function catchUp(cafe, now, calendar = []) {
  const gap = now - cafe.clock;
  const normal = C.awayAfter * 1000;
  if (gap <= normal) return { cafe: advance(cafe, now, calendar), summary: null };
  const next = copy(cafe);
  const covered = Math.min(gap, C.awayCap * 1000);
  advanceSegment(next, cafe.clock + normal, calendar);
  for (const customer of next.customers) {
    customer.expires += Math.max(0, customer.expires - next.elapsed) * (C.awayPatience - 1);
  }
  advanceSegment(next, cafe.clock + covered, calendar, C.awayPace, true);
  next.clock = now;
  startSpecial(next, calendar.at(-1)?.date);
  const delta = (after, before) => Object.fromEntries(Object.entries(after).map(([id, value]) =>
    [id, value - (before[id] ?? 0)]).filter(([, value]) => value > 0));
  return {
    cafe: next,
    summary: {
      seconds: Math.floor(covered / 1000),
      served: next.records.served - cafe.records.served,
      coins: next.records.coins - cafe.records.coins,
      xp: next.xp - cafe.xp,
      specials: next.records.dailies - cafe.records.dailies,
      rewards: Object.keys(next.decor).filter(id => !cafe.decor[id]),
      dishes: delta(next.dishesMade, cafe.dishesMade),
      grown: delta(next.grown, cafe.grown),
    },
  };
}
