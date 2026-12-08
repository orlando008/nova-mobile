// Fixed-step aquarium simulation. All positions are in meters on the pier or reef floor.
export const SPECIES = [
  { name: 'Clownfish', exhibit: 'Anemone cove', color: '#f57940', price: 8, cost: 0 },
  { name: 'Lemon tang', exhibit: 'Citrus shoal', color: '#f3c643', price: 14, cost: 28 },
  { name: 'Spotted ray', exhibit: 'Moonray lagoon', color: '#7890cc', price: 22, cost: 68 },
  { name: 'Golden seahorse', exhibit: 'Holdfast garden', color: '#f3ba46', price: 30, cost: 0 },
  { name: 'Leopard shark', exhibit: 'Leopard channel', color: '#83a2a0', price: 42, cost: 120 },
];
export const KELP_DOCK = { x: 15, z: 2.45 },
  BOARD = { x: 10.3, z: 2.4 };
export const TANKS = [-4.7, 0, 4.7, 9.55, 14.25].map((x) => ({ x, z: -1.1 }));
export const TILL = { x: -5.4, z: 2.45 },
  DOCK = { x: 5.7, z: 2.45 },
  ROPE = { x: 0, z: 3.65 };
export const DT = 1 / 30;
export const sum = (a) => a.reduce((v, n) => v + n, 0);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const capacity = (g) => 4 + 2 * g.basket;
export const basketCost = (g) => [20, 50, 90][g.basket] ?? Infinity;
export const star = (g) => g.sold.slice(0, 3).every((n) => n >= 3);
export const pierLimit = (g) => (star(g) ? 16.4 : 7);
export const canBuild = (g) => g.exhibits < SPECIES.length && (g.exhibits !== 3 || star(g));
const requests = [
  { title: 'Kelp census', counts: [0, 0, 0, 1, 1], pay: 100 },
  { title: 'Camouflage survey', counts: [0, 0, 1, 0, 1], pay: 92 },
  { title: 'Golden colors study', counts: [0, 1, 0, 2, 0], pay: 108 },
];
export const request = (g) => requests[g.orders % requests.length];
export const ready = (g) => request(g).counts.every((n, i) => g.bag[i] >= n);
function spareCatch(g, i) {
  return Math.max(0, g.bag[i] - (g.tracking ? request(g).counts[i] : 0));
}
export const CREW = {
  cashier: { name: 'Cora', role: 'Cashier', cost: 32 },
  porter: { name: 'Jules', role: 'Deckhand', cost: 64 },
};
const docks = [DOCK, KELP_DOCK];
const handcartSpeed = 2.75;
function emptyCrew() {
  return {
    cashier: false,
    porter: false,
    autoUnload: true,
    banked: 0,
    stocked: 0,
    nextBank: 0,
    crates: docks.map(() => SPECIES.map(() => 0)),
    rest: { ...DOCK },
    trip: null,
    nextCrate: 0,
  };
}
export function hire(g, role) {
  const worker = CREW[role];
  if (!worker || !Object.hasOwn(CREW, role) || g.crew[role] || g.cash < worker.cost) return null;
  g.cash -= worker.cost;
  g.crew[role] = true;
  if (role === 'cashier') g.crew.nextBank = g.tick + 240;
  return { kind: 'open', text: worker.name + ' joined the crew!' };
}
function restoreCrew(saved, g) {
  const c = emptyCrew();
  if (!saved) return c;
  const whole = (n, max = 1e12) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const point = (p) =>
    p && Number.isFinite(p.x) && Number.isFinite(p.z) && Math.abs(p.x) <= 17 && Math.abs(p.z) <= 5;
  c.cashier = saved.cashier === true;
  c.porter = saved.porter === true;
  c.autoUnload = saved.autoUnload !== false;
  for (const key of ['banked', 'stocked', 'nextBank', 'nextCrate'])
    if (whole(saved[key])) c[key] = saved[key];
  if (!c.porter) return c;
  if (Array.isArray(saved.crates) && saved.crates.length === 2) {
    for (let d = 0; d < 2; d++)
      if (Array.isArray(saved.crates[d]))
        c.crates[d] = SPECIES.map((_, i) =>
          i < g.exhibits && whole(saved.crates[d][i]) ? saved.crates[d][i] : 0,
        );
  }
  if (point(saved.rest)) c.rest = { ...saved.rest };
  const j = saved.trip;
  if (
    j &&
    whole(j.dock, 1) &&
    whole(j.type, g.exhibits - 1) &&
    whole(j.count, 3) &&
    j.count > 0 &&
    whole(j.start) &&
    j.start <= g.tick &&
    whole(j.pickup) &&
    j.start < j.pickup &&
    whole(j.end) &&
    j.pickup < j.end &&
    g.tick < j.end
  )
    c.trip = { ...j };
  return c;
}
function queueCatch(g, dock) {
  if (!g.crew.porter || !g.crew.autoUnload) return 0;
  let total = 0;
  for (let i = 0; i < g.exhibits; i++) {
    const n = spareCatch(g, i);
    g.crew.crates[dock][i] += n;
    g.bag[i] -= n;
    total += n;
  }
  return total;
}
function dispatch(g) {
  const c = g.crew,
    slots = SPECIES.length * 2;
  for (let n = 0; n < slots; n++) {
    const slot = (c.nextCrate + n) % slots,
      dock = Math.floor(slot / SPECIES.length),
      type = slot % SPECIES.length;
    const count = Math.min(3, c.crates[dock][type]);
    if (!count) continue;
    const travel = (from, to) => Math.max(1, Math.ceil(dist(from, to) / (handcartSpeed * DT)));
    const pickup = g.tick + travel(c.rest, docks[dock]);
    c.trip = { dock, type, count, start: g.tick, pickup, end: pickup + travel(docks[dock], TANKS[type]) };
    c.crates[dock][type] -= count;
    c.nextCrate = (slot + 1) % slots;
    break;
  }
}
export function porterPosition(g) {
  const c = g.crew,
    j = c.trip;
  if (!j) return { ...c.rest, angle: 0.55, load: 0 };
  const carrying = g.tick >= j.pickup;
  const from = carrying ? docks[j.dock] : c.rest,
    to = carrying ? TANKS[j.type] : docks[j.dock];
  const progress = carrying
    ? (g.tick - j.pickup) / (j.end - j.pickup)
    : (g.tick - j.start) / (j.pickup - j.start);
  return {
    x: from.x + (to.x - from.x) * progress,
    z: from.z + (to.z - from.z) * progress,
    angle: Math.atan2(to.z - from.z, to.x - from.x),
    load: carrying ? j.count : 0,
  };
}
function workShift(g, events) {
  const c = g.crew;
  if (c.cashier && g.tick >= c.nextBank) {
    c.nextBank = g.tick + 240;
    if (g.till) {
      const amount = g.till;
      g.cash += amount;
      c.banked += amount;
      g.till = 0;
      events.push({ kind: 'crew', text: 'Cora banked ' + amount + ' coins' });
    }
  }
  if (!c.porter) return;
  const j = c.trip;
  if (j && g.tick >= j.end) {
    g.stock[j.type] += j.count;
    c.stocked += j.count;
    c.rest = { ...TANKS[j.type] };
    c.trip = null;
    events.push({ kind: 'crew', text: 'Jules stocked ' + j.count + ' · ' + SPECIES[j.type].name });
  }
  if (!c.trip) dispatch(g);
}
function diveTarget(kelp) {
  return kelp
    ? { label: 'Dive in Kelp Forest', ...KELP_DOCK, action: 'kelpDive' }
    : { label: 'Dive for fish', ...DOCK, action: 'dive' };
}
export function createGame() {
  return {
    version: 2,
    crew: emptyCrew(),
    orders: 0,
    tracking: false,
    tick: 0,
    zone: 'pier',
    x: -3.35,
    z: 1.4,
    angle: 0.54,
    cash: 0,
    till: 0,
    exhibits: 1,
    basket: 0,
    bag: [0, 0, 0, 0, 0],
    stock: [0, 0, 0, 0, 0],
    sold: [0, 0, 0, 0, 0],
    fishReady: Array(30).fill(0),
    visitor: null,
    nextGuest: 0,
    hold: 0,
    focus: -1,
    moving: false,
  };
}
export function loadGame(value) {
  if (value?.version === 1) {
    const oldLists = [value.stock, value.sold, value.bag, value.fishReady];
    if (!oldLists.every((list, i) => Array.isArray(list) && list.length === (i === 3 ? 18 : 3)))
      return createGame();
    value = {
      ...value,
      version: 2,
      orders: 0,
      tracking: false,
      stock: [...value.stock, 0, 0],
      sold: [...value.sold, 0, 0],
      bag: [...value.bag, 0, 0],
      fishReady: [...value.fishReady, ...Array(12).fill(0)],
    };
  }
  if (!value || value.version !== 2) return createGame();
  const num = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const inventory = (a) => Array.isArray(a) && a.length === SPECIES.length && a.every((n) => num(n, 1e8));
  if (
    ![value.bag, value.stock, value.sold].every(inventory) ||
    !num(value.cash, 1e10) ||
    !num(value.till, 1e10) ||
    !num(value.tick, 1e12) ||
    !num(value.basket, 3) ||
    !num(value.orders, 1e10) ||
    typeof value.tracking !== 'boolean' ||
    !num(value.exhibits, SPECIES.length) ||
    value.exhibits < 1 ||
    (value.exhibits > 3 && !star(value)) ||
    (value.zone === 'kelp' && value.exhibits < 4) ||
    (value.tracking && value.exhibits < 5) ||
    !['pier', 'reef', 'kelp'].includes(value.zone) ||
    !Number.isFinite(value.x) ||
    !Number.isFinite(value.z) ||
    !Array.isArray(value.fishReady) ||
    value.fishReady.length !== SPECIES.length * 6 ||
    !value.fishReady.every((n) => num(n, 1e12)) ||
    sum(value.bag) > capacity(value)
  )
    return createGame();
  const v = value.visitor;
  const validVisitor =
    v &&
    num(v.type, value.exhibits - 1) &&
    num(v.start, value.tick) &&
    value.tick - v.start < 112 &&
    typeof v.paid === 'boolean' &&
    num(v.look, 4) &&
    (v.paid || value.stock[v.type] > 0);
  return {
    ...createGame(),
    ...value,
    crew: restoreCrew(value.crew, value),
    visitor: validVisitor ? { ...v } : null,
    angle: Number.isFinite(value.angle) ? value.angle : 0,
    nextGuest: num(value.nextGuest, 1e12) ? value.nextGuest : value.tick,
    moving: false,
    focus: -1,
    hold: 0,
  };
}
export function fishAt(g, i) {
  const type = Math.floor(i / 6),
    slot = i % 6,
    t = g.tick * DT * (0.48 + slot * 0.016) + i * 2.03;
  // Seahorses hover around holdfasts. Sharks patrol a wider channel.
  const reach = type === 3 ? 0.28 : type === 4 ? 1.65 : 0.82;
  const sway = type === 3 ? 0.24 : type === 4 ? 1.02 : 0.7;
  const x = [-3.15, 3.15, 0, -2.65, 2.65][type] + ((slot % 3) - 1) * 1.52 + Math.sin(t) * reach;
  const z =
    [0.0, -2.7, -5.8, -0.6, -4.55][type] + (Math.floor(slot / 3) - 0.5) * 1.9 + Math.cos(t * 0.81) * sway;
  return {
    x,
    z,
    type,
    i,
    angle: Math.atan2(-sway * 0.81 * Math.sin(t * 0.81), reach * Math.cos(t)),
    y: 0.78 + 0.16 * Math.sin(t * 1.32),
  };
}
export function fishList(g) {
  const list = [];
  for (
    let i = g.zone === 'kelp' ? 18 : 0,
      end = (g.zone === 'kelp' ? g.exhibits : Math.min(3, g.exhibits)) * 6;
    i < end;
    i++
  )
    if (g.fishReady[i] <= g.tick) list.push(fishAt(g, i));
  return list;
}
function closest(g, items) {
  return items.reduce((a, b) => (!a || dist(g, b) < dist(g, a) ? b : a), null);
}
export function guide(g) {
  const needs = request(g).counts.map((n, i) => Math.max(0, n - g.bag[i]));
  if (g.zone !== 'pier') {
    const localNeeds = needs.some((n, i) => n > 0 && i >= 3 === (g.zone === 'kelp'));
    if ((g.tracking && !localNeeds) || sum(g.bag) >= capacity(g))
      return { label: 'Surface with your catch', ...ROPE, action: 'surface' };
    const school = fishList(g).filter((f) => !g.tracking || needs[f.type] > 0);
    const totals = g.sold.map(
      (n, i) =>
        n +
        g.stock[i] +
        g.bag[i] +
        g.crew.crates[0][i] +
        g.crew.crates[1][i] +
        (g.crew.trip?.type === i ? g.crew.trip.count : 0),
    );
    const least = Math.min(...school.map((f) => totals[f.type]));
    const f = closest(
      g,
      school.filter((f) => totals[f.type] === least),
    );
    if (!f) return { label: 'Return to the pier', ...ROPE, action: 'surface' };
    return { label: 'Catch a ' + SPECIES[f.type].name.toLowerCase(), ...f, action: 'fish' };
  }
  if (g.tracking && ready(g)) return { label: 'Deliver ' + request(g).title, ...BOARD, action: 'deliver' };
  const loaded = g.bag.findIndex((n, i) => spareCatch(g, i) > 0);
  if (loaded !== -1)
    return { label: 'Stock ' + SPECIES[loaded].exhibit, ...TANKS[loaded], action: 'stock' };
  if (g.till && !g.crew.cashier) return { label: 'Collect ' + g.till + ' coins', ...TILL, action: 'till' };
  if (canBuild(g) && g.cash >= SPECIES[g.exhibits].cost)
    return { label: 'Open ' + SPECIES[g.exhibits].exhibit, ...TANKS[g.exhibits], action: 'build' };
  return diveTarget(g.tracking ? needs.findIndex((n) => n > 0) >= 3 : g.exhibits >= 4);
}
export function action(g) {
  if (g.zone !== 'pier') return dist(g, ROPE) < 1.32 ? 'surface' : null;
  if (g.exhibits >= 4 && dist(g, KELP_DOCK) < 1.3) return 'kelpDive';
  if (g.exhibits === 5 && dist(g, BOARD) < 1.25) return 'deliver';
  if (dist(g, DOCK) < 1.3) return 'dive';
  if (canBuild(g) && dist(g, TANKS[g.exhibits]) < 1.25) return 'build';
  return null;
}
export function interact(g, kind = action(g)) {
  if (!kind || kind !== action(g)) return null;
  if (kind === 'build') {
    const s = SPECIES[g.exhibits];
    if (g.cash < s.cost) return { kind: 'hint', text: s.cost + ' coins to open ' + s.exhibit };
    g.cash -= s.cost;
    g.exhibits++;
    return { kind: 'open', text: s.exhibit + ' is open!' };
  }
  if (kind === 'deliver') {
    const order = request(g);
    if (!ready(g)) return { kind: 'hint', text: 'Check the field request in your logbook.' };
    order.counts.forEach((n, i) => (g.bag[i] -= n));
    g.cash += order.pay;
    g.orders++;
    g.tracking = false;
    return {
      kind: 'star',
      text: (g.orders === 1 ? 'Kelp Crest earned!' : 'Request delivered!') + ' +' + order.pay + ' coins',
    };
  }
  const down = kind !== 'surface',
    kelp = kind === 'kelpDive' || g.zone === 'kelp';
  const unloaded = down ? 0 : queueCatch(g, kelp ? 1 : 0);
  g.zone = down ? (kelp ? 'kelp' : 'reef') : 'pier';
  Object.assign(g, down ? ROPE : kelp ? KELP_DOCK : DOCK, { focus: -1, hold: 0, moving: false });
  return {
    kind: 'travel',
    text: unloaded
      ? 'Left ' + unloaded + ' fish with Jules'
      : down
        ? kelp
          ? 'Kelp Forest'
          : 'Coral shallows'
        : kelp
          ? 'East Pier'
          : 'Back on the pier',
  };
}
export function upgrade(g) {
  const cost = basketCost(g);
  if (g.cash < cost) return null;
  g.cash -= cost;
  g.basket++;
  return { kind: 'open', text: 'Basket holds ' + capacity(g) + ' fish' };
}
export function step(g, input = {}) {
  g.tick++;
  const events = [],
    underwater = g.zone !== 'pier';
  let dx = input.x || 0,
    dz = input.z || 0;
  const len = Math.hypot(dx, dz);
  if (len > 0.05) {
    const speed = ((underwater ? 3.3 : 4.15) * DT) / Math.max(1, len);
    g.x = clamp(g.x + dx * speed, underwater ? -7.3 : -7, underwater ? 7.3 : pierLimit(g));
    g.z = clamp(g.z + dz * speed, underwater ? -7.7 : -1.45, underwater ? 4.5 : 3.2);
    g.angle = Math.atan2(dz, dx);
  }
  g.moving = len > 0.05;
  if (underwater) {
    const f = closest(g, fishList(g));
    if (f && dist(g, f) < 1.4 && sum(g.bag) < capacity(g)) {
      if (g.focus !== f.i) {
        g.focus = f.i;
        g.hold = 0;
      }
      if (f.type === 3 && g.moving) g.hold = 0;
      else g.hold++;
      if (g.hold >= (f.type === 3 ? 25 : 17)) {
        g.bag[f.type]++;
        g.fishReady[f.i] = g.tick + 240;
        g.hold = 0;
        g.focus = -1;
        events.push({ kind: 'catch', text: '+1 ' + SPECIES[f.type].name });
      }
    } else {
      g.focus = -1;
      g.hold = 0;
    }
  } else {
    for (let i = 0; i < g.exhibits; i++) {
      if (spareCatch(g, i) && dist(g, TANKS[i]) < 1.24) {
        const n = spareCatch(g, i);
        g.stock[i] += n;
        g.bag[i] -= n;
        events.push({ kind: 'stock', text: n + ' stocked · ' + SPECIES[i].exhibit });
      }
    }
    if (g.till && dist(g, TILL) < 1.25) {
      const n = g.till;
      g.cash += n;
      g.till = 0;
      events.push({ kind: 'cash', text: 'Collected ' + n + ' coins' });
    }
  }
  if (!g.visitor && g.tick >= g.nextGuest) {
    const available = g.stock.map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0);
    if (available.length) {
      const type = available[sum(g.sold) % available.length];
      g.visitor = { type, start: g.tick, paid: false, look: sum(g.sold) % 5 };
    }
  }
  const v = g.visitor;
  if (v) {
    const age = g.tick - v.start;
    if (!v.paid && age >= 56) {
      const wasStar = star(g);
      g.stock[v.type]--;
      g.sold[v.type]++;
      g.till += SPECIES[v.type].price;
      v.paid = true;
      events.push({ kind: 'sale', text: SPECIES[v.type].name + ' sold' });
      if (!wasStar && star(g)) events.push({ kind: 'star', text: 'Sunbeam Star! East Pier is open.' });
    }
    if (age >= 112) {
      g.visitor = null;
      g.nextGuest = g.tick + 8;
    }
  }
  workShift(g, events);
  return events;
}
