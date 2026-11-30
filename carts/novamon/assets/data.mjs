export const CONFIG = Object.freeze({
  maxTeam: 6, maxLevel: 30, starterLevel: 3, freeMonLevel: 2,
  draftsPerRoute: 2, cardsPerDraft: 3, rerollsPerRun: 3, trainingLevels: 2,
  cardWeights: { mon: 0.45, training: 0.25, item: 0.20, tutor: 0.10 },
  counterRecruitChance: 0.68, acePreviewGym: 4,
  stab: 1.25, critChance: 1 / 16, critMult: 1.5, varianceMin: 0.9, turnCap: 30,
  levelFactor: level => (level + 5) / 40,
  statAt: (base, level) => Math.round(base * (level + 4) / 5),
  drain: 0.5, recoil: 0.25, guardStep: 0.25, guardMax: 3, stunChance: 0.25,
  easyLevels: 2, charmBoost: 0.3, statBoost: 0.2, itemCharmChance: 0.4,
  berryThreshold: 0.5, berryHeal: 0.35, spikyDamage: 0.15, cloverBoost: 3,
  drainPreference: 0.25, guardPreference: 0.20, stunPreference: 0.15, recoilPenalty: 0.30,
  drainThreshold: 0.60, guardThreshold: 0.60, recoilThreshold: 0.30,
  gymTypeShare: 0.70, gymCharmChance: 0.65, gymLevelGain: 1, whistleGain: 1,
  electricUnlockGym: 4,
});

const typeRows = [
  ['Normal', '#A8A77A', '●', '⚪', '', 'Rock', 'Ghost'],
  ['Fire', '#EE8130', '♨', '🔥', 'Grass Ice Bug', 'Fire Water Rock Dragon'],
  ['Water', '#6390F0', '≈', '💧', 'Fire Ground Rock', 'Water Grass Dragon'],
  ['Electric', '#F7D02C', 'ϟ', '⚡', 'Water Flying', 'Electric Grass Dragon', 'Ground'],
  ['Grass', '#7AC74C', '❧', '🌿', 'Water Ground Rock', 'Fire Grass Poison Flying Bug Dragon'],
  ['Ice', '#96D9D6', '❄', '❄️', 'Grass Ground Flying Dragon', 'Fire Water Ice'],
  ['Fighting', '#C22E28', '✦', '🥊', 'Normal Ice Rock', 'Poison Flying Psychic Bug', 'Ghost'],
  ['Poison', '#A33EA1', '☣', '🧪', 'Grass', 'Poison Ground Rock Ghost'],
  ['Ground', '#E2BF65', '▱', '🏜️', 'Fire Electric Poison Rock', 'Grass Bug', 'Flying'],
  ['Flying', '#A98FF3', '➶', '🪽', 'Grass Fighting Bug', 'Electric Rock'],
  ['Psychic', '#F95587', '◎', '🔮', 'Fighting Poison', 'Psychic'],
  ['Bug', '#A6B91A', '✿', '🐞', 'Grass Psychic', 'Fire Fighting Poison Flying Ghost'],
  ['Rock', '#B6A136', '◆', '🪨', 'Fire Ice Flying Bug', 'Fighting Ground'],
  ['Ghost', '#735797', '☾', '👻', 'Psychic Ghost', '', 'Normal'],
  ['Dragon', '#6F35FC', '♜', '🐉', 'Dragon', ''],
];

export const TYPES = Object.fromEntries(typeRows.map(([name, color, symbol, emoji]) => [name, { name, color, symbol, emoji }]));
export const TYPE_NAMES = Object.keys(TYPES);
export const TYPE_CHART = Object.fromEntries(typeRows.map(([type, , , , strong, weak, resist = '']) => [
  type,
  Object.fromEntries(TYPE_NAMES.map(target => [target,
    strong.split(' ').includes(target) ? 2 : weak.split(' ').includes(target) ? 0.5 : resist.split(' ').includes(target) ? 0.25 : 1,
  ])),
]));

const moveRows = [
  ['Normal', 'Tackle', 40, null, 'Quick Jab', 30, 'first'],
  ['Fire', 'Ember Fang', 45, null, 'Blaze Rush', 65, 'recoil'],
  ['Water', 'Tide Pulse', 45, null, 'Aqua Shield', 35, 'guard'],
  ['Electric', 'Spark', 40, 'stun', 'Volt Dash', 35, 'first'],
  ['Grass', 'Vine Lash', 45, null, 'Leech Bloom', 40, 'drain'],
  ['Ice', 'Frost Bite', 45, null, 'Ice Shards', 25, 'double'],
  ['Fighting', 'Brawl Punch', 50, null, 'Combo Kick', 28, 'double'],
  ['Poison', 'Venom Sting', 40, 'drain', 'Sludge Toss', 50, null],
  ['Ground', 'Mud Slam', 50, null, 'Quake', 65, 'recoil'],
  ['Flying', 'Gust', 40, null, 'Dive Strike', 35, 'first'],
  ['Psychic', 'Psi Beam', 50, null, 'Mind Daze', 35, 'stun'],
  ['Bug', 'Pincer', 25, 'double', 'Silk Guard', 35, 'guard'],
  ['Rock', 'Rock Throw', 50, null, 'Boulder Crash', 65, 'recoil'],
  ['Ghost', 'Shade Claw', 45, null, 'Haunt', 35, 'stun'],
  ['Dragon', 'Drake Claw', 50, null, 'Wyrm Roar', 40, 'guard'],
];

export const MOVES = Object.fromEntries(moveRows.flatMap(([type, name, power, tag, second, power2, tag2]) => [
  [name, { name, type, power, tag }], [second, { name: second, type, power: power2, tag: tag2 }],
]));
export const MOVE_EFFECTS = {
  first: 'Acts first', drain: 'Restores half the damage dealt', double: 'Hits twice',
  recoil: 'Takes 25% of damage dealt as recoil', guard: 'Raises Guard by 25%',
  stun: '25% chance to make the target skip its next move',
};

const speciesRows = [
  ['Normal', 'Patchpuff', 'Ribbonhop', 'Woolbara', ['Rock Throw', 'Quick Jab', 'Silk Guard']],
  ['Fire', 'Embercub', 'Pyrrot', 'Cindrake', ['Blaze Rush', 'Dive Strike', 'Wyrm Roar']],
  ['Water', 'Tidal', 'Riffin', 'Breakershell', ['Ice Shards', 'Quick Jab', 'Aqua Shield']],
  ['Electric', 'Voltkit', 'Zingwing', 'Ramvolt', ['Gust', 'Volt Dash', 'Aqua Shield']],
  ['Grass', 'Mosshell', 'Sprigstep', 'Grovebulk', ['Mud Slam', 'Pincer', 'Leech Bloom']],
  ['Ice', 'Rimelyn', 'Frostfox', 'Glaciseal', ['Tide Pulse', 'Ice Shards', 'Aqua Shield']],
  ['Fighting', 'Pouchpunch', 'Jabwisp', 'Boarbell', ['Quake', 'Combo Kick', 'Silk Guard']],
  ['Poison', 'Globfrog', 'Fumescuttle', 'Hoodhaze', ['Sludge Toss', 'Pincer', 'Silk Guard']],
  ['Ground', 'Dozermole', 'Dunejack', 'Adobeetle', ['Quake', 'Quick Jab', 'Silk Guard']],
  ['Flying', 'Cloudcrane', 'Galeswift', 'Puffowl', ['Tide Pulse', 'Dive Strike', 'Aqua Shield']],
  ['Psychic', 'Dreamsnout', 'Mindfen', 'Psyolotl', ['Mind Daze', 'Quick Jab', 'Leech Bloom']],
  ['Bug', 'Snipmantis', 'Dartwing', 'Bucklerbug', ['Vine Lash', 'Dive Strike', 'Silk Guard']],
  ['Rock', 'Cragcap', 'Skitterstone', 'Pebblor', ['Boulder Crash', 'Quick Jab', 'Wyrm Roar']],
  ['Ghost', 'Wickwisp', 'Phantail', 'Quiltspecter', ['Haunt', 'Quick Jab', 'Silk Guard']],
  ['Dragon', 'Ridgewyrm', 'Ribbonwyrm', 'Geodrake', ['Quake', 'Dive Strike', 'Wyrm Roar']],
];
export const BASE_STATS = {
  Bruiser: { hp: 34, power: 13, guard: 9, speed: 8 },
  Striker: { hp: 26, power: 14, guard: 7, speed: 14 },
  Tank: { hp: 42, power: 9, guard: 13, speed: 6 },
};
const variations = [[0, 1, -1, 0], [1, 0, 0, -1], [-1, 1, 0, 1], [0, -1, 1, 1], [1, 0, -1, 0]];
export const SPECIES = Object.fromEntries(speciesRows.flatMap(([type, bruiser, striker, tank, secondMoves], row) =>
  [bruiser, striker, tank].map((name, index) => {
    const id = name.toLowerCase();
    const role = Object.keys(BASE_STATS)[index];
    const statOffsets = variations[(row * 3 + index) % variations.length];
    const stats = Object.fromEntries(Object.entries(BASE_STATS[role]).map(([stat, value], i) => [stat, value + statOffsets[i]]));
    const primary = type === 'Normal' ? 'Tackle' : moveRows[row][1];
    return [id, { id, name, role, type, stats, moves: [primary, secondMoves[index]] }];
  }),
));
export const STARTERS = ['embercub', 'tidal', 'mosshell'];
export const ELECTRIC_STARTER = 'voltkit';
export const SPECIES_BY_TYPE = Object.fromEntries(TYPE_NAMES.map(type => [type, Object.values(SPECIES).filter(mon => mon.type === type)]));

export const ITEMS = {
  'Power Band': { icon: 'power-band', text: '+20% Power', stat: 'power' },
  'Iron Shell': { icon: 'iron-shell', text: '+20% Guard', stat: 'guard' },
  'Swift Feather': { icon: 'swift-feather', text: '+20% Speed', stat: 'speed' },
  'Hearty Snack': { icon: 'hearty-snack', text: '+20% HP', stat: 'hp' },
  'Quick Bell': { icon: 'quick-bell', text: 'The first move of each battle acts first' },
  'Second Wind': { icon: 'second-wind', text: 'Survives a knockout hit at 1 HP once per battle' },
  Berry: { icon: 'berry', text: 'Heals 35% HP the first time health drops below half' },
  'Lucky Clover': { icon: 'lucky-clover', text: 'Triple critical hit chance' },
  'Spiky Coat': { icon: 'spiky-coat', text: 'Returns 15% of damage to the attacker' },
  "Coach's Whistle": { icon: 'coach-whistle', text: '+1 extra level after each gym win' },
  ...Object.fromEntries(TYPE_NAMES.map(type => [type + ' Charm', {
    icon: 'charm', type, text: '+30% damage with ' + type + ' moves',
  }])),
};

export const GYM_TIERS = [
  [2, 3, 3, 0], [3, 4, 4, 0], [3, 6, 6, 0], [4, 8, 8, 1],
  [4, 10, 10, 1], [5, 12, 12, 2], [5, 14, 14, 2], [6, 15, 17, 3],
].map(([count, level, par, items]) => ({ count, level, par, items }));

export const LEADERS = {
  Normal: 'Clover Finch', Fire: 'Arden Flint', Water: 'Mira Reed', Electric: 'Juno Pike',
  Grass: 'Fern Alder', Ice: 'Neve Vale', Fighting: 'Rocco Bale', Poison: 'Vera Marsh',
  Ground: 'Clay Dune', Flying: 'Skye Swift', Psychic: 'Selene Quill', Bug: 'Pip Meadow',
  Rock: 'Jasper Cairn', Ghost: 'Iona Wisp', Dragon: 'Rune Talon', Champion: 'Aster Summit',
};
