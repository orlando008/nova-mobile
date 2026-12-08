// Fixed-step aquarium simulation. All positions are in meters on the pier or reef floor.
export const SPECIES = [
  { name: 'Clownfish', exhibit: 'Anemone cove', color: '#f57940', price: 8, cost: 0 },
  { name: 'Lemon tang', exhibit: 'Citrus shoal', color: '#f3c643', price: 14, cost: 28 },
  { name: 'Spotted ray', exhibit: 'Moonray lagoon', color: '#7890cc', price: 22, cost: 68 },
];
export const TANKS = [-4.7, 0, 4.7].map((x) => ({ x, z: -1.1 }));
export const TILL = { x: -5.4, z: 2.45 },
  DOCK = { x: 5.7, z: 2.45 },
  ROPE = { x: 0, z: 3.65 };
export const DT = 1 / 30;
export const sum = (a) => a.reduce((v, n) => v + n, 0);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const capacity = (g) => 4 + 2 * g.basket;
export const basketCost = (g) => [20, 50, 90][g.basket] ?? Infinity;
export const star = (g) => g.sold.every((n) => n >= 3);
export function createGame() {
  return {
    version: 1,
    tick: 0,
    zone: 'pier',
    x: -3.35,
    z: 1.4,
    angle: 0.54,
    cash: 0,
    till: 0,
    exhibits: 1,
    basket: 0,
    bag: [0, 0, 0],
    stock: [0, 0, 0],
    sold: [0, 0, 0],
    fishReady: Array(18).fill(0),
    visitor: null,
    nextGuest: 0,
    hold: 0,
    focus: -1,
    moving: false,
  };
}
export function loadGame(value) {
  if (!value || value.version !== 1) return createGame();
  const num = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const triple = (a) => Array.isArray(a) && a.length === 3 && a.every((n) => num(n, 1e8));
  if (
    ![value.bag, value.stock, value.sold].every(triple) ||
    !num(value.cash, 1e10) ||
    !num(value.till, 1e10) ||
    !num(value.tick, 1e12) ||
    !num(value.basket, 3) ||
    !num(value.exhibits, 3) ||
    value.exhibits < 1 ||
    !['pier', 'reef'].includes(value.zone) ||
    !Number.isFinite(value.x) ||
    !Number.isFinite(value.z) ||
    !Array.isArray(value.fishReady) ||
    value.fishReady.length !== 18 ||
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
  const x = [-3.15, 3.15, 0][type] + ((slot % 3) - 1) * 1.52 + Math.sin(t) * 0.82;
  const z = [0.0, -2.7, -5.8][type] + (Math.floor(slot / 3) - 0.5) * 1.9 + Math.cos(t * 0.81) * 0.7;
  return {
    x,
    z,
    type,
    i,
    angle: Math.atan2(-0.567 * Math.sin(t * 0.81), 0.82 * Math.cos(t)),
    y: 0.78 + 0.16 * Math.sin(t * 1.32),
  };
}
export function fishList(g) {
  const list = [];
  for (let i = 0; i < g.exhibits * 6; i++) if (g.fishReady[i] <= g.tick) list.push(fishAt(g, i));
  return list;
}
function closest(g, items) {
  return items.reduce((a, b) => (!a || dist(g, b) < dist(g, a) ? b : a), null);
}
export function guide(g) {
  if (g.zone === 'reef') {
    if (sum(g.bag) >= capacity(g)) return { label: 'Surface with your catch', ...ROPE, action: 'surface' };
    const school = fishList(g);
    const totals = g.sold.map((n, i) => n + g.stock[i] + g.bag[i]);
    const least = Math.min(...school.map((f) => totals[f.type]));
    const f = closest(
      g,
      school.filter((f) => totals[f.type] === least),
    );
    if (!f) return { label: 'Return to the pier', ...ROPE, action: 'surface' };
    return { label: 'Catch a ' + SPECIES[f.type].name.toLowerCase(), ...f, action: 'fish' };
  }
  const loaded = g.bag.findIndex((n) => n > 0);
  if (loaded !== -1)
    return { label: 'Stock ' + SPECIES[loaded].exhibit, ...TANKS[loaded], action: 'stock' };
  if (g.till) return { label: 'Collect ' + g.till + ' coins', ...TILL, action: 'till' };
  if (g.exhibits < 3 && g.cash >= SPECIES[g.exhibits].cost)
    return { label: 'Open ' + SPECIES[g.exhibits].exhibit, ...TANKS[g.exhibits], action: 'build' };
  return { label: 'Dive for fish', ...DOCK, action: 'dive' };
}
export function action(g) {
  if (g.zone === 'reef') return dist(g, ROPE) < 1.32 ? 'surface' : null;
  if (dist(g, DOCK) < 1.3) return 'dive';
  if (g.exhibits < 3 && dist(g, TANKS[g.exhibits]) < 1.25) return 'build';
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
  const dive = kind === 'dive';
  g.zone = dive ? 'reef' : 'pier';
  Object.assign(g, dive ? ROPE : DOCK, { focus: -1, hold: 0, moving: false });
  return { kind: 'travel', text: dive ? 'Coral shallows' : 'Back on the pier' };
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
    underwater = g.zone === 'reef';
  let dx = input.x || 0,
    dz = input.z || 0;
  const len = Math.hypot(dx, dz);
  if (len > 0.05) {
    const speed = ((underwater ? 3.3 : 4.15) * DT) / Math.max(1, len);
    g.x = clamp(g.x + dx * speed, underwater ? -7.3 : -7, underwater ? 7.3 : 7);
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
      if (++g.hold >= 17) {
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
      if (g.bag[i] && dist(g, TANKS[i]) < 1.24) {
        const n = g.bag[i];
        g.stock[i] += n;
        g.bag[i] = 0;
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
      if (!wasStar && star(g)) events.push({ kind: 'star', text: 'Sunbeam Star earned!' });
    }
    if (age >= 112) {
      g.visitor = null;
      g.nextGuest = g.tick + 8;
    }
  }
  return events;
}
