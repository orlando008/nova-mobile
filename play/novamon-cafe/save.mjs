const key = 'nova-mobile.novamon-cafe.save';

export function defaultSave() {
  return { format: 1, cafe: null, settings: { music: 0.42, sfx: 0.55, haptics: true, reducedMotion: false } };
}

export function migrate(raw) {
  const defaults = defaultSave();
  if (raw?.format !== 1) return defaults;
  const cafe = raw.cafe;
  return {
    ...defaults,
    cafe: cafe ? { records: { served: 0, coins: 0, dishes: 0, left: 0 }, batches: {}, clockRemainder: 0, ...cafe } : null,
    settings: { ...defaults.settings, ...raw.settings },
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
