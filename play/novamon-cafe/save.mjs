const key = 'nova-mobile.novamon-cafe.save';

export function defaultSave() {
  return { format: 1, cafe: null, away: null, goldenSeen: false, settings: { music: 0.42, sfx: 0.55, haptics: true, reducedMotion: false } };
}

export function migrate(raw) {
  const defaults = defaultSave();
  if (raw?.format !== 1) return defaults;
  const cafe = raw.cafe;
  return {
    ...defaults,
    away: raw.away ? { specials: 0, rewards: [], ...raw.away } : null,
    goldenSeen: raw.goldenSeen ?? false,
    cafe: cafe ? {
      batches: {}, clockRemainder: 0, dishesMade: {}, nightStart: null, daily: null, golden: false,
      ...cafe,
      records: { served: 0, coins: 0, dishes: 0, left: 0, bestSmiles: 0, dailies: 0, dailyStreak: 0, lastDailyDate: null, ...cafe.records },
      grown: { berry: 0, herb: 0, ...cafe.grown },
      mons: Object.fromEntries(Object.entries(cafe.mons ?? {}).map(([id, mon]) =>
        [id, { friendship: mon.dishes ?? 0, lastTreat: null, ...mon }])),
    } : null,
    settings: { ...defaults.settings, ...raw.settings },
  };
}

export function combineSummaries(first, second) {
  if (!first || !second) return first ?? second;
  const combine = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(key =>
    [key, (a[key] ?? 0) + (b[key] ?? 0)]));
  return {
    seconds: first.seconds + second.seconds,
    served: first.served + second.served,
    coins: first.coins + second.coins,
    xp: first.xp + second.xp,
    specials: (first.specials ?? 0) + (second.specials ?? 0),
    rewards: [...new Set([...(first.rewards ?? []), ...(second.rewards ?? [])])],
    dishes: combine(first.dishes, second.dishes),
    grown: combine(first.grown, second.grown),
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(key);
    try {
      return { save: migrate(raw ? JSON.parse(raw) : null), available: true };
    } catch {
      return { save: defaultSave(), available: true };
    }
  } catch {
    return { save: defaultSave(), available: false };
  }
}

export function store(save) {
  try {
    localStorage.setItem(key, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
