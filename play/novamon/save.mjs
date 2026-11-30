import { GYM_TIERS, TYPES } from '../../carts/novamon/assets/data.mjs';
import { nameOf, unlockedFromRun } from '../../carts/novamon/code.js';

const key = 'nova-mobile.novamon.save';

export function localDate(now = new Date()) {
  const two = part => String(part).padStart(2, '0');
  return [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
}

export function defaultSave() {
  return {
    format: 1, run: null, daily: { date: null, done: false, badges: 0, share: '' },
    records: { bestBadges: 0, championWins: 0, dailyStreak: 0, lastDailyDate: null, bestDaily: 0 },
    novadex: {}, unlocks: { starters: [] },
    settings: { music: 0.32, sfx: 0.65, haptics: true, speed: 1, easy: false },
  };
}

export function migrateSave(raw) {
  const defaults = defaultSave();
  if (raw?.format !== 1) return defaults;
  return {
    ...defaults,
    run: raw.run ? { seen: raw.run.team?.map(mon => mon.species) ?? [], ...raw.run } : null,
    daily: { ...defaults.daily, ...raw.daily },
    records: { ...defaults.records, ...raw.records },
    novadex: raw.novadex ?? defaults.novadex,
    unlocks: { ...defaults.unlocks, ...raw.unlocks },
    settings: { ...defaults.settings, ...raw.settings },
  };
}

export function readSave() {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        return { save: migrateSave(JSON.parse(raw)), available: true };
      } catch {
        return { save: defaultSave(), available: true };
      }
    }
    return { save: defaultSave(), available: true };
  } catch {
    return { save: defaultSave(), available: false };
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(key, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function shareText(run) {
  const badgeRow = run.gyms.map((gym, index) =>
    index < run.badges.length ? TYPES[gym.type]?.emoji ?? '🏆' : '⬛').join('');
  return [
    'Novamon Daily ' + run.date + '  ' + run.badges.length + '/' + GYM_TIERS.length,
    badgeRow,
    run.team.length ? 'Team: ' + run.team.map(nameOf).join(' · ') : '',
  ].filter(Boolean).join('\n');
}

export function recordDex(save, run) {
  for (const species of run.seen) save.novadex[species] ??= { seen: true, bestGym: 0 };
  const last = run.log.at(-1);
  if (!last) return;
  for (const mon of last.teams[0]) {
    const entry = save.novadex[mon.species];
    entry.bestGym = Math.max(entry.bestGym, last.gym + 1);
  }
}

export function recordDaily(save, run) {
  if (run.mode !== 'daily' || save.daily.date > run.date || (save.daily.date === run.date && save.daily.done)) return;
  const count = run.badges.length;
  save.daily = { date: run.date, done: true, badges: count, share: shareText(run) };
  save.records.bestDaily = Math.max(save.records.bestDaily, count);
  const last = Date.parse(save.records.lastDailyDate);
  const gap = Date.parse(run.date) - last;
  save.records.dailyStreak = gap === 86400000 ? save.records.dailyStreak + 1 : 1;
  save.records.lastDailyDate = run.date;
}

export function recordBattle(save, run) {
  save.records.bestBadges = Math.max(save.records.bestBadges, run.badges.length);
  save.unlocks.starters = unlockedFromRun(run, save.unlocks.starters);
  const champion = run.badges.length === GYM_TIERS.length;
  if (champion) save.records.championWins++;
  if (champion || !run.log.at(-1).won) recordDaily(save, run);
}
