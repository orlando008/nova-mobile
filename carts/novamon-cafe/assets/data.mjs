export const CONFIG = {
  levelXp: [0, 24, 100, 240, 700, 1800, 3200, 5200, 8000, 12600],
  starterCoins: 35, starterDecor: 'meadow-cups',
  fitBest: 1.5, fitOther: 0.75,
  styles: { Quick: { speed: 1.3, drain: 1.25 }, Hearty: { double: 0.2 }, Steady: { drain: 0.6 } },
  drainPerMin: 6, restPerMin: 20, tiredAt: 15, restedAt: 80, tiredSpeed: 0.5,
  staffSeats: [2, 2, 3, 3, 4, 4, 5, 5, 5, 5],
  friendshipLevels: [0, 40, 120, 260, 480], friendshipSpeed: 0.05,
  treatXp: 25, treatCooldown: 1200, signatureLevel: 3, signaturePrice: 1.5,
  arriveBase: 11, arriveMin: 4, arrivePerAppeal: 0.05, jitter: 0.3,
  twoDishChance: 0.35, groupChance: 0.05, togoFrom: 4, togoShare: 0.2, togoPay: 1.5, tripSeconds: 15,
  patience: 120, loungePatience: 1.5, tipBase: 0.10, tipPer10Appeal: 0.01, tipMax: 0.30, smilesMax: 50,
  pantryMax: 20, berrySeconds: 20, herbSeconds: 30, rushSpeed: 2,
  tierCost: [1, 4, 10], tierSpeed: 0.2, baseRoomValue: 100,
  visitAt: { Bruiser: 6, Striker: 15, Tank: 28 }, visitCheck: 120, visitChance: 0.34,
  maxVisitors: 2, visitStay: 300, tutorialVisitorAt: 22,
  dayLength: 600, nightLength: 300, nightFrom: 7,
  dailyCount: 15, dailyFallbackCoins: 500, goldenFriends: 15,
  awayAfter: 30, awayPace: 0.012, awayCap: 28800, awayPatience: 2,
};

export const STARTERS = ['embercub', 'tidal', 'mosshell'];
export const STATIONS = {
  oven: { name: 'Oven', room: 'ground', icon: '♨', types: ['Fire', 'Dragon'] },
  tea: { name: 'Tea bar', room: 'ground', icon: '♨', types: ['Water', 'Grass'] },
  garden: { name: 'Garden', room: 'garden', icon: '✿', types: ['Grass', 'Bug', 'Ground'] },
  espresso: { name: 'Espresso bar', room: 'espresso', icon: '☕', types: ['Electric'] },
  delivery: { name: 'Delivery hatch', room: 'terrace', icon: '↗', types: ['Flying', 'Normal'] },
  frost: { name: 'Frost counter', room: 'frost', icon: '❄', types: ['Ice'] },
  kitchen: { name: 'Kitchen', room: 'cellar', icon: '♨', types: ['Fighting', 'Rock'] },
  lounge: { name: 'Night lounge', room: 'lounge', icon: '☾', types: ['Ghost', 'Psychic', 'Poison'] },
};
export const ROOMS = {
  ground: { name: 'Ground Floor', level: 1, cost: 0, stations: ['oven', 'tea'], tables: 3, slots: ['wall', 'floor', 'table'] },
  garden: { name: 'Garden Patio', level: 2, cost: 150, stations: ['garden'], tables: 2, slots: ['wall', 'floor', 'table'] },
  espresso: { name: 'Espresso Corner', level: 3, cost: 400, stations: ['espresso'], tables: 2, slots: ['wall', 'floor', 'table'] },
  terrace: { name: 'Front Terrace', level: 4, cost: 900, stations: ['delivery'], tables: 3, slots: ['wall', 'wall', 'floor', 'table'] },
  frost: { name: 'Frost Parlor', level: 5, cost: 1800, stations: ['frost'], tables: 2, slots: ['wall', 'floor', 'table'] },
  cellar: { name: 'Cellar Kitchen', level: 6, cost: 3500, stations: ['kitchen'], tables: 0, groups: 1, slots: ['wall', 'floor', 'table'] },
  lounge: { name: 'Night Lounge', level: 7, cost: 6000, stations: ['lounge'], tables: 3, slots: ['wall', 'wall', 'floor', 'table'] },
  upper: { name: 'Upper Dining Room', level: 8, cost: 10000, stations: [], tables: 4, staffSeats: 2, slots: ['wall', 'wall', 'floor', 'table', 'table'] },
  rooftop: { name: 'Rooftop Garden', level: 9, cost: 16000, stations: [], tables: 3, doubled: ['Dragon', 'Flying'], slots: ['wall', 'wall', 'floor', 'floor', 'table'] },
};

const dishRows = [
  ['ember-bun', 'Ember Bun', 'oven', 8, 6, 1],
  ['leaf-tea', 'Leaf Tea', 'tea', 6, 5, 1],
  ['lagoon-soda', 'Lagoon Soda', 'tea', 10, 9, 2],
  ['berry-tart', 'Berry Tart', 'oven', 14, 12, 2, 'berry'],
  ['honey-herb-tea', 'Honey Herb Tea', 'tea', 16, 15, 3, 'herb'],
  ['spark-espresso', 'Spark Espresso', 'espresso', 5, 7, 3],
  ['thunder-latte', 'Thunder Latte', 'espresso', 12, 14, 4],
  ['snow-cone', 'Snow Cone', 'frost', 7, 8, 5],
  ['glacier-sundae', 'Glacier Sundae', 'frost', 18, 22, 6, 'berry'],
  ['dragonfruit-cake', 'Dragonfruit Cake', 'oven', 30, 30, 6, 'berry'],
  ['hearty-stew', 'Hearty Stew', 'kitchen', 25, 28, 6, 'herb'],
  ['boulder-platter', 'Boulder Platter', 'kitchen', 40, 50, 7, ['berry', 'herb']],
  ['dream-cocoa', 'Dream Cocoa', 'lounge', 12, 16, 7],
];
export const DISHES = Object.fromEntries(dishRows.map(([id, name, station, time, price, level, ingredient]) =>
  [id, { name, station, time, price, level, ingredients: [ingredient].flat().filter(Boolean), night: station === 'lounge', art: id }]));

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
  woolbara: 'honey-herb-tea', cindrake: 'dragonfruit-cake', riffin: 'leaf-tea', ramvolt: 'thunder-latte',
  grovebulk: 'honey-herb-tea', rimelyn: 'snow-cone', frostfox: 'snow-cone', glaciseal: 'glacier-sundae',
  skitterstone: 'hearty-stew', pebblor: 'boulder-platter', boarbell: 'boulder-platter',
  adobeetle: 'dragonfruit-cake', puffowl: 'lagoon-soda', dartwing: 'leaf-tea', bucklerbug: 'berry-tart',
  geodrake: 'dragonfruit-cake',
};
const defaultFavorite = {
  Normal: 'leaf-tea', Fire: 'ember-bun', Water: 'leaf-tea', Electric: 'spark-espresso',
  Grass: 'honey-herb-tea', Ice: 'snow-cone', Fighting: 'hearty-stew', Poison: 'dream-cocoa',
  Ground: 'berry-tart', Flying: 'leaf-tea', Psychic: 'dream-cocoa', Bug: 'honey-herb-tea',
  Rock: 'hearty-stew', Ghost: 'dream-cocoa', Dragon: 'ember-bun',
};
export const SPECIES = Object.fromEntries(speciesRows.map(([id, name, type, role]) =>
  [id, { name, type, role, style: styles[role], favorite: visitors[id] ?? defaultFavorite[type] }]));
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
  ['ice-crystals', 'Crystal Garland', 'wall', 310, 5, '❄️', { Ice: 11, Water: 4 }],
  ['frost-vase', 'Frosted Vase', 'table', 380, 5, 'glacier-sundae', { Ice: 13, Flying: 3 }],
  ['glacier-rug', 'Glacier Rug', 'floor', 340, 5, '🧊', { Ice: 8, Water: 4 }],
  ['ember-hearth', 'Ember Hearth', 'floor', 490, 5, '🔥', { Fire: 13, Dragon: 6 }],
  ['kinetic-clock', 'Kinetic Clock', 'wall', 410, 5, '⚡', { Electric: 11, Normal: 3 }],
  ['herb-display', 'Herb Display', 'table', 260, 5, 'herb', { Grass: 10, Bug: 5 }],
  ['ring-poster', 'Sparring Poster', 'wall', 420, 6, '🥊', { Fighting: 12, Normal: 4 }],
  ['training-stone', 'Training Stone', 'floor', 430, 6, '🪨', { Fighting: 11, Rock: 6 }],
  ['cairn', 'River Stone Cairn', 'floor', 390, 6, '🪨', { Rock: 12, Ground: 4 }],
  ['cliff-display', 'Cliff Display', 'table', 430, 6, 'boulder-platter', { Rock: 13, Fighting: 4 }],
  ['old-map', 'Old Trail Map', 'wall', 390, 6, '🗺️', { Ground: 11, Flying: 4 }],
  ['night-garland', 'Moon Lanterns', 'wall', 530, 7, 'lantern', { Ghost: 12, Psychic: 5 }],
  ['cocoa-cups', 'Midnight Cups', 'table', 560, 7, 'dream-cocoa', { Ghost: 11, Poison: 8 }],
  ['star-curtain', 'Star Curtain', 'wall', 480, 7, '🌟', { Psychic: 13, Ghost: 5 }],
  ['crystal-table', 'Stargazer Crystal', 'table', 480, 7, '🔮', { Psychic: 11, Poison: 5 }],
  ['moon-planter', 'Moonflower Planter', 'floor', 480, 7, '🪴', { Poison: 13, Ghost: 5 }],
  ['violet-tiles', 'Violet Mosaic', 'floor', 460, 7, '🟣', { Poison: 10, Psychic: 6 }],
  ['upper-daisies', 'Window Daisies', 'table', 625, 8, 'daily-planter', { Grass: 12, Normal: 7 }],
  ['trestle-rug', 'Trestle Rug', 'floor', 690, 8, 'daily-rug', { Normal: 14, Fighting: 7 }],
  ['moon-tapestry', 'Moon Tapestry', 'wall', 690, 8, 'daily-tapestry', { Ghost: 15, Psychic: 4 }],
  ['fire-urn', 'Fireglazed Urn', 'table', 730, 8, 'daily-urn', { Fire: 13, Dragon: 7 }],
  ['roof-stars', 'Sky Lanterns', 'wall', 780, 9, 'daily-garland', { Flying: 15, Psychic: 4 }],
  ['roof-mosaic', 'Wyrm Mosaic', 'wall', 810, 9, 'daily-tile', { Dragon: 15, Rock: 5 }],
  ['roof-fountain', 'Cloudfall Fountain', 'floor', 840, 9, 'daily-fountain', { Flying: 10, Dragon: 6 }],
];
const dailyPieces = [
  ['planter', 'Daisy Planter', 'floor'], ['rug', 'Woven Rug', 'floor'],
  ['tapestry', 'Window Tapestry', 'wall'], ['urn', 'Ceramic Urn', 'table'],
  ['lamp', 'Petal Lamp', 'table'], ['crate', 'Herb Crate', 'floor'],
  ['garland', 'Glass Garland', 'wall'], ['bird', 'Songbird Figurine', 'table'],
  ['terrarium', 'Moss Terrarium', 'table'], ['tile', 'Carved Tile', 'wall'],
];
const dailyThemes = [
  ['meadow', 'Meadow', 0, ['Grass', 'Bug', 'Ground', 'Normal', 'Rock']],
  ['sunrise', 'Sunrise', 62, ['Fire', 'Electric', 'Flying', 'Fighting', 'Dragon']],
  ['twilight', 'Twilight', 218, ['Water', 'Ice', 'Psychic', 'Poison', 'Ghost']],
];
const dailyDecor = dailyThemes.flatMap(([theme, name, hue, types]) =>
  dailyPieces.map(([id, piece, slot], index) => [
    theme + '-' + id,
    { name: name + ' ' + piece, slot, level: 1, art: 'daily-' + id, reward: 'daily', hue,
      appeal: { [types[index % 5]]: 9 + index % 3, [types[(index + 1) % 5]]: 3 } },
  ]));
export const DAILY_DECOR = dailyDecor.map(([id]) => id);
export const GOLDEN_SIGN = 'golden-sign';
export const DECOR = Object.fromEntries([
  ...decorRows.map(([id, name, slot, price, level, art, appeal]) => [id, { name, slot, price, level, art, appeal }]),
  ...dailyDecor,
  [GOLDEN_SIGN, { name: 'Golden Sign', slot: 'wall', level: 10, art: GOLDEN_SIGN,
    reward: 'golden', appeal: { Normal: 16, Dragon: 8 } }],
]);

export const TOWNSFOLK = [
  ['Alma', '#a44939', '#3d231e', '#c5865e'], ['Ben', '#5288a9', '#784528', '#ffcfad'],
  ['Celeste', '#77619a', '#674639', '#f9c397'], ['Dario', '#667242', '#252737', '#91634d'],
  ['Ella', '#d59235', '#a6532f', '#f5ba91'], ['Finn', '#416e63', '#e2b471', '#ffcbb3'],
  ['Gia', '#b05776', '#221d24', '#c58a60'], ['Harper', '#6c83ac', '#68646b', '#e8b594'],
];
