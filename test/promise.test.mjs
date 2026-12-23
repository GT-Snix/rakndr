import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPromise, makePromise, promiseSentence, reminders } from "../src/core/promise.js";
import { defaultState, rollover, shortsLimit } from "../src/core/state.js";
import { question } from "../src/core/shorts.js";

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const good = { name: "  Ember ", studyMinutes: 30, shortsLimit: 3, why: "So I finish my course by March." };

function hatched(now) {
  const s = defaultState(now);
  return { ...s, dragon: { ...s.dragon, stage: "hatchling", hatchedAt: now } };
}

test("what you type is checked", () => {
  assert.equal(cleanPromise(good).value.name, "Ember");
  assert.match(cleanPromise({ ...good, name: " " }).error, /name/);
  assert.match(cleanPromise({ ...good, name: "x".repeat(21) }).error, /20/);
  assert.match(cleanPromise({ ...good, studyMinutes: 0 }).error, /study/);
  assert.match(cleanPromise({ ...good, shortsLimit: -1 }).error, /Shorts/);
  assert.match(cleanPromise({ ...good, why: "y".repeat(141) }).error, /140/);
  assert.equal(cleanPromise({ ...good, shortsLimit: 0 }).value.shortsLimit, 0);
});

test("a first promise counts from now and sets the Shorts limit", () => {
  const now = at(2026, 12, 23);
  const { state } = makePromise(hatched(now), good, now);
  assert.equal(state.dragon.name, "Ember");
  assert.equal(state.promise.studyMinutes, 30);
  assert.equal(state.promise.madeAt, now);
  assert.equal(shortsLimit(state), 3);
});

test("a changed promise starts tomorrow and is counted", () => {
  const now = at(2026, 12, 23);
  let s = makePromise(hatched(now), good, now).state;
  s = makePromise(s, { ...good, studyMinutes: 15, shortsLimit: 10 }, now + 1000).state;
  assert.equal(s.promise.studyMinutes, 30, "still today's promise");
  assert.equal(shortsLimit(s), 3);
  assert.equal(s.promise.changes, 1);
  assert.equal(makePromise(s, { ...good, studyMinutes: 15, shortsLimit: 10 }, now).state.promise.changes, 1, "saving the same change again isn't another change");
  s = rollover(s, at(2026, 12, 24));
  assert.equal(s.promise.studyMinutes, 15);
  assert.equal(s.promise.next, null);
  // Taking a change back before it starts.
  let t = makePromise(hatched(now), good, now).state;
  t = makePromise(t, { ...good, studyMinutes: 60 }, now).state;
  t = makePromise(t, good, now).state;
  assert.equal(t.promise.next, null);
});

test("the day a promise is made doesn't count against it", () => {
  const now = at(2026, 12, 23, 23);
  let s = makePromise(hatched(now), { ...good, studyMinutes: 60 }, now).state;
  s = rollover(s, at(2026, 12, 24));
  assert.equal(s.history.at(-1).kept, true);
  s = rollover(s, at(2026, 12, 25));
  assert.equal(s.history.at(-1).kept, false, "the next day it does");
});

test("promiseSentence", () => {
  assert.equal(promiseSentence({ studyMinutes: 30, shortsLimit: 1 }), "Study 30 minutes a day, and open Shorts at most 1 time.");
  assert.equal(promiseSentence({ studyMinutes: 60, shortsLimit: 0 }), "Study 60 minutes a day, and don't open Shorts at all.");
});

test("reminders: how yesterday went, once", () => {
  let s = makePromise(hatched(at(2026, 12, 22)), good, at(2026, 12, 22)).state;
  s = rollover(s, at(2026, 12, 23, 9)); // promise day: not counted
  let r = reminders(s, at(2026, 12, 23, 9));
  assert.equal(r.notes.length, 0);
  s = { ...r.state, today: { ...r.state.today, studyMinutes: 40 } };
  s = rollover(s, at(2026, 12, 24, 9));
  r = reminders(s, at(2026, 12, 24, 9));
  assert.equal(r.notes[0].title, "Promise kept");
  assert.match(r.notes[0].message, /Ember/);
  assert.equal(reminders(r.state, at(2026, 12, 24, 10)).notes.length, 0);
  s = rollover(r.state, at(2026, 12, 25, 9));
  r = reminders(s, at(2026, 12, 25, 9));
  assert.equal(r.notes[0].title, "Promise broken");
  assert.match(r.notes[0].message, /finish my course/);
});

test("reminders: the evening nudge and the hungry dragon", () => {
  let s = makePromise(hatched(at(2026, 12, 22)), good, at(2026, 12, 22)).state;
  s = rollover(s, at(2026, 12, 23, 9));
  s = reminders(s, at(2026, 12, 23, 9)).state;
  s.today.studyMinutes = 10;
  assert.equal(reminders(s, at(2026, 12, 23, 18)).notes.length, 0, "not before 7pm");
  let r = reminders(s, at(2026, 12, 23, 20));
  assert.equal(r.notes[0].title, "Ember is waiting");
  assert.match(r.notes[0].message, /20 minutes to go/);
  assert.equal(reminders(r.state, at(2026, 12, 23, 21)).notes.length, 0, "once a day");
  assert.equal(reminders({ ...s, focus: { endsAt: 0 } }, at(2026, 12, 23, 20)).notes.length, 0, "not while focusing");

  let h = { ...r.state, dragon: { ...r.state.dragon, hunger: 75 } };
  r = reminders(h, at(2026, 12, 23, 21));
  assert.equal(r.notes[0].title, "Ember is hungry");
  assert.equal(reminders(r.state, at(2026, 12, 23, 22)).notes.length, 0, "once per time it gets hungry");
  h = { ...r.state, dragon: { ...r.state.dragon, hunger: 40 } };
  h = reminders(h, at(2026, 12, 23, 22)).state;
  h = { ...h, dragon: { ...h.dragon, hunger: 71 } };
  assert.equal(reminders(h, at(2026, 12, 23, 23)).notes.length, 1, "and again next time");
  assert.equal(reminders(defaultState(0), at(2026, 12, 23, 23)).notes.length, 0, "eggs don't get hungry");
});

test("past the limit, the Shorts question quotes your reason", () => {
  const ask = (opens) => question("open", { opens, limit: 3, swiped: 0, reason: good.why }).detail;
  assert.doesNotMatch(ask(3), /also said/);
  assert.match(ask(4), /You also said why: "So I finish my course by March."/);
});
