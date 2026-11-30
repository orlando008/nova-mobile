import { CONFIG as C, STARTERS, STATIONS, ROOMS, DISHES, DECOR, SPECIES, VISITORS, TYPES, TOWNSFOLK } from './assets/data.mjs';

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
  return { nickname: SPECIES[id].name, energy: maximumEnergy, resting: false, garden: 0, crop: 'berry', dishes: 0 };
}

export function newCafe({ seed, starter, now = 0 }) {
  if (!STARTERS.includes(starter)) throw new RangeError('Choose a café starter');
  const stations = { oven: makeStation(), tea: makeStation() };
  const assignment = starter === 'embercub' ? 'oven' : 'tea';
  stations[assignment].slots[0] = starter;
  return {
    seed: seed >>> 0, rng: seed >>> 0, clock: now, clockRemainder: 0, elapsed: 0, id: 0,
    coins: C.starterCoins, xp: 0, level: 1, smiles: [], rooms: { ground: makeRoom('ground') },
    stations, mons: { [starter]: makeMon(starter) }, orders: [], customers: [], visitors: [],
    pantry: { berry: 0, herb: 0 }, batches: {}, decor: { [C.starterDecor]: 1 },
    menu: { [assignment === 'oven' ? 'ember-bun' : 'leaf-tea']: true },
    nextCustomer: 1, nextVisitor: C.visitCheck, tutorial: { served: false, placed: false, befriend: false, invited: false },
    records: { served: 0, coins: 0, dishes: 0, left: 0 },
  };
}

export function resumeClock(cafe, now) {
  return now > cafe.clock ? { ...cafe, clock: now } : cafe;
}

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
  return fit * (style.speed ?? 1) * tier * rest * (rushed ? C.rushSpeed : 1);
}

export function appealFor(cafe) {
  const appeal = Object.fromEntries(TYPES.map(type => [type, 0]));
  for (const mon of Object.keys(cafe.mons)) appeal[SPECIES[mon].type]++;
  for (const station of Object.keys(cafe.stations)) {
    for (const type of STATIONS[station].types) appeal[type] += 2;
  }
  for (const room of Object.values(cafe.rooms)) {
    for (const placed of room.decor) {
      if (!placed) continue;
      for (const [type, value] of Object.entries(DECOR[placed].appeal)) appeal[type] += value;
    }
  }
  return appeal;
}

const appealSum = cafe => Object.values(appealFor(cafe)).reduce((sum, value) => sum + value, 0);
const tableCount = cafe => Object.keys(cafe.rooms).reduce((count, room) => count + ROOMS[room].tables, 0);
const seats = cafe => C.staffSeats[cafe.level - 1];
const staff = (cafe, station) => cafe.stations[station]?.slots.filter(Boolean) ?? [];
const unlockedDish = (cafe, id) => Boolean(DISHES[id] && cafe.level >= DISHES[id].level && cafe.stations[DISHES[id].station]);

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
  if (station !== null) next.stations[station].slots[slot] = mon;
  return next;
}

export function rest(cafe, mon) {
  const member = cafe.mons[mon];
  if (!member || member.resting || member.energy >= C.restedAt) return cafe;
  if (Object.values(cafe.mons).filter(n => n.resting).length >= seats(cafe)) return cafe;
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
  if (!piece || cafe.level < piece.level || cafe.coins < piece.price) return cafe;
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
  if (!unlockedDish(cafe, dish) || Boolean(cafe.menu[dish]) === on) return cafe;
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
    id: ++cafe.id, dish, [owner]: ownerId, remaining: DISHES[dish].time,
    worker: null, rushed: false, prepared: false,
  };
  if (owner === 'visitor') cafe.orders.unshift(order);
  else cafe.orders.push(order);
}

export function befriend(cafe, visitorId) {
  const visitor = cafe.visitors.find(entry => entry.id === visitorId);
  if (!visitor || visitor.requested || !unlockedDish(cafe, visitor.dish)) return cafe;
  const next = copy(cafe);
  next.visitors.find(entry => entry.id === visitorId).requested = true;
  orderDish(next, visitor.dish, 'visitor', visitorId);
  return next;
}

export function eligibleVisitors(cafe) {
  const appeal = appealFor(cafe);
  return VISITORS.filter(id => {
    const mon = SPECIES[id];
    return !cafe.mons[id] && !cafe.visitors.some(visitor => visitor.mon === id) &&
      appeal[mon.type] >= C.visitAt[mon.role] && unlockedDish(cafe, mon.favorite) &&
      Object.keys(cafe.stations).some(station => bestFit(id, station));
  });
}

function hostVisitor(cafe, mon, dish, tutorial = false) {
  cafe.visitors.push({ id: ++cafe.id, mon, dish, at: cafe.elapsed, requested: false, tutorial });
}

function updateVisitors(cafe) {
  cafe.visitors = cafe.visitors.filter(v => v.tutorial || v.requested || cafe.elapsed - v.at < C.visitStay);
  if (!cafe.tutorial.invited && cafe.tutorial.placed && cafe.tutorial.served && cafe.elapsed >= C.tutorialVisitorAt) {
    if (!cafe.mons.patchpuff) {
      const dish = staff(cafe, 'oven').length ? 'ember-bun' : 'leaf-tea';
      hostVisitor(cafe, 'patchpuff', dish, true);
    }
    cafe.tutorial.invited = true;
  }
  if (cafe.elapsed < cafe.nextVisitor) return;
  cafe.nextVisitor += C.visitCheck;
  if (!cafe.tutorial.befriend || cafe.visitors.length >= C.maxVisitors) return;
  const eligible = eligibleVisitors(cafe);
  if (eligible.length && random(cafe) < C.visitChance) {
    const chosen = weighted(cafe, eligible, id => 1 / C.visitAt[SPECIES[id].role]);
    hostVisitor(cafe, chosen, SPECIES[chosen].favorite);
  }
}

function enterCustomer(cafe) {
  if (cafe.elapsed < cafe.nextCustomer || cafe.customers.length >= tableCount(cafe)) return;
  const possible = Object.keys(cafe.menu).filter(id =>
    cafe.menu[id] && unlockedDish(cafe, id) && staff(cafe, DISHES[id].station).length);
  if (!possible.length) return;
  const interval = Math.max(C.arriveMin, C.arriveBase - C.arrivePerAppeal * appealSum(cafe));
  cafe.nextCustomer = cafe.elapsed + Math.max(1, Math.round(interval * (1 + C.jitter * (2 * random(cafe) - 1))));
  const count = random(cafe) < C.twoDishChance ? 2 : 1;
  const dishes = Array.from({ length: count }, () => weighted(cafe, possible, id => 1 / Math.sqrt(DISHES[id].price)));
  const id = ++cafe.id;
  cafe.customers.push({
    id, person: pick(cafe, TOWNSFOLK.map((_, i) => i)), count, remaining: count,
    price: dishes.reduce((price, dish) => price + DISHES[dish].price, 0),
    expires: cafe.elapsed + C.patience, toGo: cafe.level >= C.togoFrom && staff(cafe, 'delivery').length > 0 &&
      random(cafe) < C.togoShare, trip: C.tripSeconds, courier: null,
  });
  for (const dish of dishes) orderDish(cafe, dish, 'customer', id);
}

function finishCustomer(cafe, customer, happy) {
  cafe.customers = cafe.customers.filter(entry => entry.id !== customer.id);
  cafe.orders = cafe.orders.filter(entry => entry.customer !== customer.id);
  cafe.smiles.push(happy);
  if (cafe.smiles.length > C.smilesMax) cafe.smiles.shift();
  if (!happy) {
    cafe.records.left++;
    return;
  }
  const tip = Math.min(C.tipMax, C.tipBase + Math.floor(appealSum(cafe) / 10) * C.tipPer10Appeal);
  const coins = Math.round(customer.price * (customer.toGo ? C.togoPay : 1) * (1 + tip));
  cafe.coins += coins;
  cafe.xp += customer.count;
  while (cafe.level < C.levelXp.length && cafe.xp >= C.levelXp[cafe.level]) cafe.level++;
  cafe.records.coins += coins;
  cafe.records.served++;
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
    const base = Object.keys(DISHES).find(dish => DISHES[dish].station === id && !DISHES[dish].ingredient && unlockedDish(cafe, dish));
    if (base && !(base in cafe.menu)) cafe.menu[base] = true;
  }
}

function finishOrder(cafe, order, worker) {
  if (worker) {
    cafe.mons[worker].dishes++;
    const chance = C.styles[SPECIES[worker].style].double;
    if (order.customer && chance && !cafe.batches[order.dish] && random(cafe) < chance) cafe.batches[order.dish] = 1;
  }
  cafe.records.dishes++;
  cafe.orders = cafe.orders.filter(job => job.id !== order.id);
  if (order.visitor) {
    const visitor = cafe.visitors.find(entry => entry.id === order.visitor);
    if (visitor) recruit(cafe, visitor);
  } else {
    const customer = cafe.customers.find(entry => entry.id === order.customer);
    if (customer && --customer.remaining === 0 && !customer.toGo) finishCustomer(cafe, customer, true);
  }
}

function cook(cafe, station, monId) {
  let order = cafe.orders.find(job => job.worker === monId);
  if (!order) {
    order = cafe.orders.find(job => {
      const { ingredient, station: kitchen } = DISHES[job.dish];
      return !job.worker && kitchen === station && (job.prepared || job.visitor || cafe.batches[job.dish] ||
        !ingredient || cafe.pantry[ingredient] > 0);
    });
    if (!order) return;
    if (!order.prepared && order.customer && cafe.batches[order.dish]) {
      delete cafe.batches[order.dish];
      finishOrder(cafe, order, null);
      return;
    }
    if (!order.prepared && order.customer && DISHES[order.dish].ingredient) cafe.pantry[DISHES[order.dish].ingredient]--;
    order.worker = monId;
    order.prepared = true;
  }
  order.remaining -= workSpeed(cafe, monId, station, order.rushed);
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
  cafe.pantry[mon.crop] = Math.min(C.pantryMax, cafe.pantry[mon.crop] + 1);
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

function updateStaff(cafe) {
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
      if (mon.energy < C.tiredAt && resting < seats(cafe)) {
        releaseWork(cafe, monId);
        mon.resting = true;
        resting++;
      } else if (station === 'garden') grow(cafe, monId);
      else if (station === 'delivery') deliver(cafe, monId);
      else cook(cafe, station, monId);
    }
  }
}

export function advance(cafe, now) {
  const elapsed = now - cafe.clock;
  if (!(elapsed > 0)) return cafe;
  const total = elapsed + cafe.clockRemainder;
  const seconds = Math.floor(total / 1000);
  const clockRemainder = total % 1000;
  if (!seconds) return { ...cafe, clock: now, clockRemainder };
  const next = copy(cafe);
  next.clock = now;
  next.clockRemainder = clockRemainder;
  for (let second = 0; second < seconds; second++) {
    next.elapsed++;
    enterCustomer(next);
    updateStaff(next);
    updateVisitors(next);
    for (const customer of [...next.customers]) {
      if (customer.expires <= next.elapsed) finishCustomer(next, customer, false);
    }
  }
  return next;
}
