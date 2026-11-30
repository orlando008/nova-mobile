export const CONFIG = {
  levelXp: [0, 24, 100, 240],
  starterCoins: 35, starterDecor: 'meadow-cups',
  fitBest: 1.5, fitOther: 0.75,
  styles: { Quick: { speed: 1.3, drain: 1.25 }, Hearty: { double: 0.2 }, Steady: { drain: 0.6 } },
  drainPerMin: 6, restPerMin: 20, tiredAt: 15, restedAt: 80, tiredSpeed: 0.5,
  staffSeats: [2, 2, 3, 3],
  arriveBase: 11, arriveMin: 4, arrivePerAppeal: 0.05, jitter: 0.3,
  twoDishChance: 0.35, togoFrom: 4, togoShare: 0.2, togoPay: 1.5, tripSeconds: 15,
  patience: 120, tipBase: 0.10, tipPer10Appeal: 0.01, tipMax: 0.30, smilesMax: 50,
  pantryMax: 20, berrySeconds: 20, herbSeconds: 30, rushSpeed: 2,
  tierCost: [1, 4, 10], tierSpeed: 0.2, baseRoomValue: 100,
  visitAt: { Bruiser: 6, Striker: 15, Tank: 28 }, visitCheck: 45, visitChance: 0.50,
  maxVisitors: 2, visitStay: 300, tutorialVisitorAt: 22,
};

export const STARTERS = ['embercub', 'tidal', 'mosshell'];
export const STATIONS = {
  oven: { name: 'Oven', room: 'ground', icon: '♨', types: ['Fire', 'Dragon'] },
  tea: { name: 'Tea bar', room: 'ground', icon: '♨', types: ['Water', 'Grass'] },
  garden: { name: 'Garden', room: 'garden', icon: '✿', types: ['Grass', 'Bug', 'Ground'] },
  espresso: { name: 'Espresso bar', room: 'espresso', icon: '☕', types: ['Electric'] },
  delivery: { name: 'Delivery hatch', room: 'terrace', icon: '↗', types: ['Flying', 'Normal'] },
};
export const ROOMS = {
  ground: { name: 'Ground Floor', level: 1, cost: 0, stations: ['oven', 'tea'], tables: 3, slots: ['wall', 'floor', 'table'] },
  garden: { name: 'Garden Patio', level: 2, cost: 150, stations: ['garden'], tables: 2, slots: ['wall', 'floor', 'table'] },
  espresso: { name: 'Espresso Corner', level: 3, cost: 400, stations: ['espresso'], tables: 2, slots: ['wall', 'floor', 'table'] },
  terrace: { name: 'Front Terrace', level: 4, cost: 900, stations: ['delivery'], tables: 3, slots: ['wall', 'wall', 'floor', 'table'] },
};

const dishRows = [
  ['ember-bun', 'Ember Bun', 'oven', 8, 6, 1],
  ['leaf-tea', 'Leaf Tea', 'tea', 6, 5, 1],
  ['lagoon-soda', 'Lagoon Soda', 'tea', 10, 9, 2],
  ['berry-tart', 'Berry Tart', 'oven', 14, 12, 2, 'berry'],
  ['honey-herb-tea', 'Honey Herb Tea', 'tea', 16, 15, 3, 'herb'],
  ['spark-espresso', 'Spark Espresso', 'espresso', 5, 7, 3],
  ['thunder-latte', 'Thunder Latte', 'espresso', 12, 14, 4],
];
export const DISHES = Object.fromEntries(dishRows.map(([id, name, station, time, price, level, ingredient]) =>
  [id, { name, station, time, price, level, ingredient }]));

const speciesRows = [
  ["patchpuff", "Patchpuff", "Normal", "Bruiser"],
  ["ribbonhop", "Ribbonhop", "Normal", "Striker"],
  ["woolbara", "Woolbara", "Normal", "Tank"],
  ["embercub", "Embercub", "Fire", "Bruiser"],
  ["pyrrot", "Pyrrot", "Fire", "Striker"],
  ["cindrake", "Cindrake", "Fire", "Tank"],
  ["tidal", "Tidal", "Water", "Bruiser"],
  ["riffin", "Riffin", "Water", "Striker"],
  ["breakershell", "Breakershell", "Water", "Tank"],
  ["voltkit", "Voltkit", "Electric", "Bruiser"],
  ["zingwing", "Zingwing", "Electric", "Striker"],
  ["ramvolt", "Ramvolt", "Electric", "Tank"],
  ["mosshell", "Mosshell", "Grass", "Bruiser"],
  ["sprigstep", "Sprigstep", "Grass", "Striker"],
  ["grovebulk", "Grovebulk", "Grass", "Tank"],
  ["rimelyn", "Rimelyn", "Ice", "Bruiser"],
  ["frostfox", "Frostfox", "Ice", "Striker"],
  ["glaciseal", "Glaciseal", "Ice", "Tank"],
  ["pouchpunch", "Pouchpunch", "Fighting", "Bruiser"],
  ["jabwisp", "Jabwisp", "Fighting", "Striker"],
  ["boarbell", "Boarbell", "Fighting", "Tank"],
  ["globfrog", "Globfrog", "Poison", "Bruiser"],
  ["fumescuttle", "Fumescuttle", "Poison", "Striker"],
  ["hoodhaze", "Hoodhaze", "Poison", "Tank"],
  ["dozermole", "Dozermole", "Ground", "Bruiser"],
  ["dunejack", "Dunejack", "Ground", "Striker"],
  ["adobeetle", "Adobeetle", "Ground", "Tank"],
  ["cloudcrane", "Cloudcrane", "Flying", "Bruiser"],
  ["galeswift", "Galeswift", "Flying", "Striker"],
  ["puffowl", "Puffowl", "Flying", "Tank"],
  ["dreamsnout", "Dreamsnout", "Psychic", "Bruiser"],
  ["mindfen", "Mindfen", "Psychic", "Striker"],
  ["psyolotl", "Psyolotl", "Psychic", "Tank"],
  ["snipmantis", "Snipmantis", "Bug", "Bruiser"],
  ["dartwing", "Dartwing", "Bug", "Striker"],
  ["bucklerbug", "Bucklerbug", "Bug", "Tank"],
  ["cragcap", "Cragcap", "Rock", "Bruiser"],
  ["skitterstone", "Skitterstone", "Rock", "Striker"],
  ["pebblor", "Pebblor", "Rock", "Tank"],
  ["wickwisp", "Wickwisp", "Ghost", "Bruiser"],
  ["phantail", "Phantail", "Ghost", "Striker"],
  ["quiltspecter", "Quiltspecter", "Ghost", "Tank"],
  ["ridgewyrm", "Ridgewyrm", "Dragon", "Bruiser"],
  ["ribbonwyrm", "Ribbonwyrm", "Dragon", "Striker"],
  ["geodrake", "Geodrake", "Dragon", "Tank"],
];
const styles = { Striker: 'Quick', Bruiser: 'Hearty', Tank: 'Steady' };
const visitors = {
  patchpuff: 'ember-bun', ribbonhop: 'leaf-tea', embercub: 'ember-bun', pyrrot: 'ember-bun',
  tidal: 'lagoon-soda', breakershell: 'lagoon-soda', voltkit: 'spark-espresso', zingwing: 'thunder-latte',
  mosshell: 'leaf-tea', sprigstep: 'leaf-tea', dozermole: 'berry-tart', dunejack: 'leaf-tea',
  cloudcrane: 'honey-herb-tea', snipmantis: 'berry-tart', ridgewyrm: 'berry-tart',
};
const defaultFavorite = {
  Normal: 'leaf-tea', Fire: 'ember-bun', Water: 'leaf-tea', Electric: 'spark-espresso',
  Grass: 'honey-herb-tea', Ice: 'lagoon-soda', Fighting: 'ember-bun', Poison: 'honey-herb-tea',
  Ground: 'berry-tart', Flying: 'leaf-tea', Psychic: 'lagoon-soda', Bug: 'honey-herb-tea',
  Rock: 'berry-tart', Ghost: 'leaf-tea', Dragon: 'ember-bun',
};
export const SPECIES = Object.fromEntries(speciesRows.map(([id, name, type, role]) =>
  [id, { name, type, role, style: styles[role], favorite: visitors[id] ?? defaultFavorite[type] }]));
export const VISITORS = Object.keys(visitors);
export const TYPES = [...new Set(Object.values(SPECIES).map(mon => mon.type))];
export const TYPE_COLORS = {
  Normal: '#bfa97c', Fire: '#e89168', Water: '#76bfdb', Electric: '#ebc65f', Grass: '#94bd69',
  Ice: '#8cd2d5', Fighting: '#df7d74', Poison: '#b784c0', Ground: '#ce9f71', Flying: '#a7ace4',
  Psychic: '#df9cbb', Bug: '#a6bd67', Rock: '#b7a28a', Ghost: '#9b8ebc', Dragon: '#a49ad8',
};

const decorRows = [
  ['meadow-cups', 'Meadow Teacups', 'table', 50, 1, 'cups', { Grass: 3, Normal: 4 }],
  ['lantern-garland', 'Lantern Garland', 'wall', 95, 1, 'lantern', { Fire: 5, Dragon: 2 }],
  ['river-bell', 'River Wind Chime', 'wall', 85, 1, '🎐', { Water: 5, Flying: 2 }],
  ['golden-bun', 'Baker’s Display', 'table', 105, 1, 'ember-bun', { Normal: 6, Fire: 3 }],
  ['dragon-banner', 'Dragon Banner', 'wall', 160, 1, '🐉', { Dragon: 7, Fire: 2 }],
  ['pebble-fountain', 'Pebble Fountain', 'floor', 210, 2, 'fountain', { Water: 10, Ground: 4 }],
  ['fern-planter', 'Fern Planter', 'floor', 100, 2, '🪴', { Grass: 6, Bug: 4 }],
  ['firefly-string', 'Firefly Lights', 'wall', 140, 2, '✨', { Bug: 8, Grass: 4 }],
  ['prairie-bench', 'Prairie Bench', 'floor', 180, 2, '🪵', { Ground: 8, Normal: 4 }],
  ['berry-basket', 'Berry Basket', 'table', 100, 2, 'berry', { Bug: 5, Ground: 5 }],
  ['tide-glass', 'Tideglass Vase', 'table', 350, 3, '🏺', { Water: 15, Flying: 4 }],
  ['lightning-print', 'Lightning Print', 'wall', 145, 3, '⚡', { Electric: 6, Flying: 2 }],
  ['glow-lamp', 'Glow Lamp', 'table', 220, 3, '🕯️', { Electric: 10, Fire: 3 }],
  ['cloud-mobile', 'Cloud Mobile', 'wall', 220, 4, '☁️', { Flying: 8, Normal: 3 }],
  ['terrace-rug', 'Quilted Rug', 'floor', 180, 4, '🧶', { Flying: 6, Normal: 7 }],
  ['dragon-tile', 'Dragon Mosaic', 'wall', 290, 4, '🟣', { Dragon: 14, Fire: 4 }],
];
export const DECOR = Object.fromEntries(decorRows.map(([id, name, slot, price, level, art, appeal]) =>
  [id, { name, slot, price, level, art, appeal }]));

export const TOWNSFOLK = [
  ['Alma', '#a44939', '#3d231e', '#c5865e'], ['Ben', '#5288a9', '#784528', '#ffcfad'],
  ['Celeste', '#77619a', '#674639', '#f9c397'], ['Dario', '#667242', '#252737', '#91634d'],
  ['Ella', '#d59235', '#a6532f', '#f5ba91'], ['Finn', '#416e63', '#e2b471', '#ffcbb3'],
  ['Gia', '#b05776', '#221d24', '#c58a60'], ['Harper', '#6c83ac', '#68646b', '#e8b594'],
];
