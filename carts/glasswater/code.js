// The viewfinder, pointer input and stored negatives share a 400-unit square.
export const FIELD = 400;
export const HZ = 30;
export const DURATION = 60 * HZ;
export const RECHARGE = 8 * HZ;
export const FILM = 6;
export const SITES = [
  {
    name: 'The Kelp Gardens',
    art: 'garden',
    zone: 'Sunlight zone',
    depth: 85,
    color: '#92e5c8',
    note: 'Among the fronds, two small travelers drift on the afternoon tide.',
  },
  {
    name: 'The Drowned Cloister',
    art: 'cloister',
    zone: 'Twilight zone',
    depth: 460,
    color: '#91dcff',
    note: 'Follow the wingbeats through the arches of a drowned city.',
  },
  {
    name: 'The Midnight Trench',
    art: 'trench',
    zone: 'Midnight zone',
    depth: 1820,
    color: '#e3baff',
    note: 'Send a sonar call into the dark. Something enormous may answer.',
  },
];
export const ASSIGNMENTS = [
  { name: 'Quiet observer', task: 'Bring back a two-star plate of each species without using sonar.' },
  { name: 'Call and response', task: 'Record both special poses in the response window of one sonar call.' },
  { name: 'First contact', task: 'Earn three stars for the Atlas whale in your first two exposures.' },
];

export function assignmentMet(d) {
  if (d.site === 0) {
    return d.ping < 0 && [0, 1].every((id) => d.shots.some((s) => s.id === id && rating(s.score) >= 2));
  }
  if (d.site === 1) {
    const replies = d.shots.filter(
      (s) => s.id >= 0 && s.pose && s.tick - s.ping > HZ * 0.8 && s.tick - s.ping < HZ * 3.8,
    );
    return replies.some((a) => replies.some((b) => a.id !== b.id && a.ping === b.ping));
  }
  return d.shots.slice(0, 2).some((s) => s.id === 5 && rating(s.score) === 3);
}

export const SPECIES = [
  {
    art: 'dragon',
    name: 'Ember seadragon',
    pose: 'Leaf dance',
    width: 115,
    note: 'Its scarlet fronds turn with the kelp. Only the bright eye gives the little mimic away.',
  },
  {
    art: 'jelly',
    name: 'Apricot moon jelly',
    pose: 'Bell bloom',
    width: 124,
    note: 'A single contraction sends a wave of peach-colored light around the rim of its bell.',
  },
  {
    art: 'ray',
    name: 'Cloister manta',
    pose: 'Wing flare',
    width: 172,
    note: 'It banks through the stone arches with a scattering of gold across its wings.',
  },
  {
    art: 'dumbo',
    name: 'Copper dumbo',
    pose: 'Ear flutter',
    width: 105,
    note: 'Two copper fins keep this little octopus aloft above the drowned cloister steps.',
  },
  {
    art: 'angler',
    name: 'Gilded angler',
    pose: 'Lantern flare',
    width: 127,
    note: 'Its golden lantern lights up first. A moment later, an unlikely smile emerges from the dark.',
  },
  {
    art: 'whale',
    name: 'Atlas whale',
    pose: 'Starfall',
    width: 232,
    note: 'When the great traveler answers the bathysphere, constellations ripple along its back.',
  },
];
export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
export const rating = (score) => (score >= 88 ? 3 : score >= 65 ? 2 : 1);
export function siteOpen(site, album) {
  return site === 0 || (siteOpen(site - 1, album) && !!album[site * 2 - 2] && !!album[site * 2 - 1]);
}
export function createDive(site, seed) {
  return {
    site,
    seed: seed >>> 0,
    tick: 0,
    ping: -10000,
    film: FILM,
    shots: [],
    x: 200,
    y: 200,
    held: false,
    target: -1,
    focus: 0,
    done: false,
  };
}
export function soundSonar(d) {
  if (d.done || d.tick - d.ping < RECHARGE) return false;
  d.ping = d.tick;
  return true;
}
export function animals(d) {
  const t = d.tick / HZ;
  const since = (d.tick - d.ping) / HZ;
  const phase = ((d.seed % 1031) / 1031) * Math.PI * 2;
  return [0, 1].map((lane) => {
    const id = 2 * d.site + lane;
    const species = SPECIES[id];
    const p = t * [0.25, 0.15, 0.27, 0.2, 0.18, 0.12][id] + phase + lane * 2.8;
    const natural = (t + lane * 3 + phase) % 7;
    const pose = (since > 0.8 && since < 3.8) || (natural > 5.3 && natural < 6.6);
    const swim = Math.sin(p);
    const x = 200 + swim * (id === 5 ? 91 : 124);
    const flourish = pose ? Math.sin(t * 2.4 + id) * [7, 4, 10, 9, 2, 3][id] : 0;
    const y = flourish + (lane ? 252 : 122) + Math.sin(p * 1.66 + id) * (id === 3 ? 42 : 27);
    const bob = Math.sin(t * (pose ? 3 : 1.8) + lane);
    const width = species.width * (1 + 0.07 * Math.cos(p * 0.87));
    // The whale swims through the porthole only when called.
    const visibility = id === 5 ? clamp((since - 0.4) / 2, 0, 1) * clamp((15 - since) / 2, 0, 1) : 1;
    return {
      id,
      x,
      y,
      width,
      pose,
      visibility,
      bob,
      turn: Math.tanh(7 * Math.cos(p)),
      angle: Math.sin(p + id) * 0.12 + (pose ? bob * 0.09 : 0),
    };
  });
}
export function aim(d, x, y) {
  d.x = clamp(x, 0, FIELD);
  d.y = clamp(y, 0, FIELD);
}
export function cancelAim(d) {
  d.held = false;
  d.focus = 0;
  d.target = -1;
}
function subject(d) {
  let nearest = null;
  for (const animal of animals(d)) {
    if (animal.visibility < 0.45) continue;
    const distance = Math.hypot(animal.x - d.x, animal.y - d.y);
    const radius = animal.width * 0.28 + 19;
    if (distance < radius && (!nearest || distance < nearest.distance))
      nearest = { animal, distance, radius };
  }
  return nearest;
}
export function step(d) {
  if (d.done) return;
  d.tick++;
  if (d.tick >= DURATION) {
    d.done = true;
    cancelAim(d);
    return;
  }
  if (!d.held) return;
  const next = subject(d)?.animal.id ?? -1;
  if (next !== d.target) d.focus = 0;
  d.target = next;
  d.focus = next < 0 ? 0 : Math.min(1, d.focus + 1 / (HZ * 0.82));
}
export function expose(d) {
  if (!d.held || d.done) return null;
  const match = subject(d);
  const valid = match && d.target === match.animal.id && d.focus >= 0.34;
  const id = valid ? match.animal.id : -1;
  const pose = !!valid && match.animal.pose;
  const score = valid
    ? Math.round(22 + 36 * d.focus + 24 * (1 - match.distance / match.radius) + (pose ? 18 : 0))
    : 0;
  const shot = { id, score, pose, x: d.x, y: d.y, tick: d.tick, ping: d.ping, seed: d.seed, site: d.site };
  d.shots.push(shot);
  d.film--;
  d.done = d.film === 0;
  cancelAim(d);
  return shot;
}
export function validNegative(p, id) {
  return (
    p &&
    p.id === id &&
    p.site === Math.floor(id / 2) &&
    Number.isInteger(p.score) &&
    p.score >= 1 &&
    p.score <= 100 &&
    Number.isInteger(p.tick) &&
    p.tick >= 0 &&
    p.tick < DURATION &&
    Number.isInteger(p.ping) &&
    p.ping <= p.tick &&
    Number.isInteger(p.seed) &&
    typeof p.pose === 'boolean' &&
    [p.x, p.y].every((v) => Number.isFinite(v) && v >= 0 && v <= FIELD)
  );
}
