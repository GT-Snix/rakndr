// The promise you make the dragon when it hatches, and the reminders that
// quote it back to you. Pure functions, so they're tested in Node.

import { dayKey } from "./state.js";
import { callIt } from "./species.js";

export const NAME_MAX = 20;
export const WHY_MAX = 140;
export const STUDY_CHOICES = [15, 30, 45, 60, 90, 120];
export const EVENING_HOUR = 19; // the "you still owe it some study" reminder comes after 7pm

// Checks what was typed on the promise page. Returns { value } or { error }.
export function cleanPromise(input = {}) {
  const name = String(input.name ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { error: "Give it a name." };
  if ([...name].length > NAME_MAX) return { error: `Keep the name to ${NAME_MAX} letters.` };
  const studyMinutes = Math.round(Number(input.studyMinutes));
  if (!(studyMinutes >= 5 && studyMinutes <= 600)) return { error: "Pick how long you'll study each day." };
  const shortsLimit = Math.round(Number(input.shortsLimit));
  if (!(shortsLimit >= 0 && shortsLimit <= 50)) return { error: "Shorts a day should be between 0 and 50." };
  const why = String(input.why ?? "").trim().replace(/\s+/g, " ");
  if ([...why].length > WHY_MAX) return { error: `Keep the reason to ${WHY_MAX} characters.` };
  return { value: { name, studyMinutes, shortsLimit, why } };
}

// Making the promise, or changing it. A first promise counts from now.
// A change waits until tomorrow (see rollover in state.js), and the dragon
// keeps count of changes. Renaming the dragon is always fine.
export function makePromise(state, input, now) {
  const { value, error } = cleanPromise(input);
  if (error) return { error };
  const { name, ...terms } = value;
  const dragon = { ...state.dragon, name };
  const old = state.promise;
  let promise;
  if (!old) {
    promise = { ...terms, madeAt: now, changes: 0, next: null };
  } else {
    const same = (t) => t.studyMinutes === terms.studyMinutes && t.shortsLimit === terms.shortsLimit && t.why === terms.why;
    if (same(old.next ?? old)) promise = old;
    else if (same(old)) promise = { ...old, next: null }; // took a change back before it started
    else promise = { ...old, next: terms, changes: old.changes + 1 };
  }
  return { state: { ...state, dragon, promise } };
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// "Study 30 minutes a day, and open Shorts at most 5 times."
export function promiseSentence({ studyMinutes, shortsLimit }) {
  const shorts = shortsLimit === 0 ? "don't open Shorts at all" : `open Shorts at most ${plural(shortsLimit, "time")}`;
  return `Study ${plural(studyMinutes, "minute")} a day, and ${shorts}.`;
}

const quote = (why) => (why ? ` You said: "${why}"` : "");

function previousDay(key) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d - 1).getTime());
}

// Reminders due now. Each kind is shown once: `state.sent` remembers.
// Returns { state, notes: [{ id, title, message }] }.
export function reminders(state, now) {
  const notes = [];
  const sent = { ...state.sent };
  const { dragon, promise: p, today } = state;
  const name = callIt(dragon);

  // How yesterday went, the first time we see the new day.
  const last = state.history.at(-1);
  if (p && last && sent.dayResult !== last.date) {
    sent.dayResult = last.date;
    const counted = dayKey(p.madeAt) < last.date && last.date === previousDay(today.date);
    if (counted && last.kept) {
      notes.push({ id: "rakndr-day", title: "Promise kept",
        message: `Yesterday you kept your promise to ${name}. Streak: ${plural(state.streak.count, "day")}.` });
    } else if (counted) {
      notes.push({ id: "rakndr-day", title: "Promise broken",
        message: `Yesterday's promise to ${name} slipped. ${name} is still here, and today is a new one.${quote(p.why)}` });
    }
  }

  // Evening, and today's study isn't done.
  const left = p ? p.studyMinutes - today.studyMinutes : 0;
  const counts = p && dayKey(p.madeAt) < today.date;
  if (counts && left > 0 && !state.focus && new Date(now).getHours() >= EVENING_HOUR && sent.evening !== today.date) {
    sent.evening = today.date;
    notes.push({ id: "rakndr-evening", title: `${name} is waiting`,
      message: `You promised ${plural(p.studyMinutes, "minute")} today. ${plural(left, "minute")} to go.${quote(p.why)}` });
  }

  // Getting hungry. Once each time it crosses the line.
  const hungry = dragon.stage !== "egg" && dragon.hunger >= 70;
  if (hungry && !sent.hungry) {
    notes.push({ id: "rakndr-hungry", title: `${name} is hungry`,
      message: "It's been a while since you studied. Fifteen minutes would help." });
  }
  sent.hungry = hungry;

  return { state: { ...state, sent }, notes };
}
