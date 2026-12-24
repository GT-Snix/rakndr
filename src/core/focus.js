// Focus sessions, and how the dragon's body changes with time.
// Study feeds it. Time without study makes it hungry and tired.

import { clamp100, levelFor } from "./state.js";
import { pickSpecies } from "./species.js";

export const FOCUS_LENGTHS = [15, 25, 50];
const MIN_MINUTES = 5, MAX_MINUTES = 180;

// Per minute the browser is open and you're not studying.
const HUNGER_PER_MINUTE = 4 / 60;   // +4 an hour
const ENERGY_PER_MINUTE = -3 / 60;  // -3 an hour
const MOOD_DRIFT = 0.02;            // mood slowly settles back toward 60
const MAX_AWAY_MINUTES = 8 * 60;    // a long sleep counts as 8 hours, not 3 days

export function startFocus(state, minutes, now) {
  if (state.focus) return state;
  const m = Math.round(Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, Number(minutes) || 25)));
  return { ...state, focus: { startedAt: now, minutes: m, endsAt: now + m * 60_000 } };
}

export function focusLeftMs(state, now) {
  return state.focus ? Math.max(0, state.focus.endsAt - now) : 0;
}

// Finish the session: in full if its time is up, otherwise as stopped early.
// Returns { state, result } where result says what happened, or null.
export function finishFocus(state, now, { early = false, random = Math.random } = {}) {
  const focus = state.focus;
  if (!focus) return { state, result: null };
  const complete = now >= focus.endsAt;
  if (!complete && !early) return { state, result: null };

  const minutes = complete ? focus.minutes : Math.floor((now - focus.startedAt) / 60_000);
  const xp = minutes + (complete ? 10 : 0);
  const before = levelFor(state.dragon.xp);
  // The first session you finish hatches the egg, and the egg decides who's inside.
  const hatched = complete && state.dragon.stage === "egg";
  const dragon = {
    ...state.dragon,
    ...(hatched ? { stage: "hatchling", hatchedAt: now, species: pickSpecies(random) } : {}),
    xp: state.dragon.xp + xp,
    hunger: clamp100(state.dragon.hunger - minutes * 0.8),
    energy: clamp100(state.dragon.energy + minutes),
    mood: clamp100(state.dragon.mood + (complete ? 6 : -3)),
    sessions: (state.dragon.sessions ?? 0) + (complete ? 1 : 0),
  };
  const today = {
    ...state.today,
    studyMinutes: state.today.studyMinutes + minutes,
    xpEarned: state.today.xpEarned + xp,
  };
  return {
    state: { ...state, focus: null, dragon, today },
    result: { complete, hatched, minutes, xp, levelUp: levelFor(dragon.xp) > before ? levelFor(dragon.xp) : null },
  };
}

// Time passing. Called about once a minute; `vitalsAt` remembers the last call.
export function passTime(state, now) {
  const since = state.vitalsAt ?? now;
  const minutes = Math.min(MAX_AWAY_MINUTES, Math.max(0, (now - since) / 60_000));
  if (minutes === 0) return { ...state, vitalsAt: now };
  const d = state.dragon;
  // While you're studying, hunger and energy hold steady: the session pays out at the end.
  const resting = !state.focus;
  const dragon = {
    ...d,
    hunger: clamp100(d.hunger + (resting ? HUNGER_PER_MINUTE * minutes : 0)),
    energy: clamp100(d.energy + (resting ? ENERGY_PER_MINUTE * minutes : 0)),
    mood: clamp100(d.mood + (60 - d.mood) * Math.min(1, MOOD_DRIFT * minutes)),
  };
  return { ...state, dragon, vitalsAt: now };
}

export function formatLeft(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
