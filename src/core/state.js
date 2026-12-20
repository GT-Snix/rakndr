// Rakndr's whole saved state, and the pure rules that change it.
// Nothing in here touches browser APIs, so it runs in tests as plain Node.

export const STATE_VERSION = 1;

export const DEFAULT_SETTINGS = Object.freeze({
  hidden: false,        // dragon hidden on pages
  size: "normal",       // "normal" | "small"
  mode: "sit",          // "sit" | "roam"
  spot: Object.freeze({ x: 1, y: 1 }), // 0..1 across and down the window; 1,1 is bottom right
  shortsLimit: 5,       // Shorts opens allowed per day
  notifications: true,
});

// Local calendar date, e.g. "2026-12-17". Days roll over at local midnight.
export function dayKey(time) {
  const d = new Date(time);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function emptyDay(key) {
  return { date: key, shortsOpens: 0, shortsSwiped: 0, studyMinutes: 0, xpEarned: 0 };
}

export function defaultState(now) {
  return {
    version: STATE_VERSION,
    installedAt: now,
    lastSeenAt: now,
    dragon: {
      stage: "egg",     // "egg" | "hatchling" | "young" | "adult"
      name: null,
      hatchedAt: null,
      xp: 0,
      hunger: 20,       // 0 full .. 100 starving (rises when you slack)
      mood: 70,         // 0 miserable .. 100 delighted
      energy: 60,       // 0 drained .. 100 fired up (study fills it)
      lastPetAt: null,
    },
    promise: null,      // { text, studyMinutes, shortsLimit, madeAt }
    today: emptyDay(dayKey(now)),
    history: [],        // past days, oldest first, capped
    streak: { count: 0, best: 0, lastKeptDate: null },
    settings: { ...DEFAULT_SETTINGS },
  };
}

const HISTORY_CAP = 120;

// Fill in anything missing from an older or partial saved state.
export function normalize(saved, now) {
  const base = defaultState(now);
  if (!saved || typeof saved !== "object") return base;
  return {
    ...base,
    ...saved,
    version: STATE_VERSION,
    dragon: { ...base.dragon, ...saved.dragon },
    today: { ...base.today, ...saved.today },
    history: Array.isArray(saved.history) ? saved.history.slice(-HISTORY_CAP) : [],
    streak: { ...base.streak, ...saved.streak },
    settings: { ...base.settings, ...saved.settings },
  };
}

// Shorts opens allowed per day. A promise overrides the setting.
export function shortsLimit(state) {
  return state.promise?.shortsLimit ?? state.settings.shortsLimit;
}

// Petting cheers the dragon up, but only once a minute: you can't pet your way
// out of a day of Shorts.
export const PET_COOLDOWN_MS = 60_000;
export function pet(state, now) {
  if (now - (state.dragon.lastPetAt ?? 0) < PET_COOLDOWN_MS) return state;
  const mood = Math.min(100, state.dragon.mood + 2);
  return { ...state, dragon: { ...state.dragon, mood, lastPetAt: now } };
}

// A day is kept if Shorts stayed within the limit and, once a promise
// exists, the promised study time was met.
export function dayKept(day, state) {
  const study = state.promise?.studyMinutes ?? 0;
  return day.shortsOpens <= shortsLimit(state) && day.studyMinutes >= study;
}

function previousDayKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d - 1).getTime());
}

// Close out "today" if the calendar has moved on. Returns a new state.
export function rollover(state, now) {
  const key = dayKey(now);
  if (state.today.date === key) return state;

  const finished = state.today;
  const kept = dayKept(finished, state);
  const streak = { ...state.streak };
  if (kept) {
    streak.count = streak.lastKeptDate === previousDayKey(finished.date) ? streak.count + 1 : 1;
    streak.lastKeptDate = finished.date;
    streak.best = Math.max(streak.best, streak.count);
  } else {
    streak.count = 0;
  }
  // Whole days with the browser never opened break the streak too:
  // the dragon can't vouch for a day it didn't see.
  if (finished.date !== previousDayKey(key)) streak.count = 0;

  return {
    ...state,
    today: emptyDay(key),
    history: [...state.history, { ...finished, kept }].slice(-HISTORY_CAP),
    streak,
  };
}

// Level curve: each level costs a little more than the last.
// Level 1 at 0 XP, level 2 at 50, level 3 at 200, level 4 at 450, ...
export function levelFor(xp) {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}

export function xpForLevel(level) {
  return 50 * (level - 1) ** 2;
}
