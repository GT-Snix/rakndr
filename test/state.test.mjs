import { test } from "node:test";
import assert from "node:assert/strict";
import { dayKey, defaultState, normalize, rollover, levelFor, xpForLevel } from "../src/core/state.js";

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

test("dayKey uses the local calendar date", () => {
  assert.equal(dayKey(at(2026, 12, 17, 0)), "2026-12-17");
  assert.equal(dayKey(at(2026, 12, 17, 23)), "2026-12-17");
});

test("normalize fills gaps in old saved state", () => {
  const s = normalize({ dragon: { xp: 99 }, settings: { hidden: true } }, at(2026, 12, 17));
  assert.equal(s.dragon.xp, 99);
  assert.equal(s.dragon.stage, "egg");
  assert.equal(s.settings.hidden, true);
  assert.equal(s.settings.shortsLimit, 5);
});

test("normalize survives garbage", () => {
  assert.equal(normalize(null, 0).dragon.stage, "egg");
  assert.equal(normalize("x", 0).dragon.stage, "egg");
});

test("rollover does nothing on the same day", () => {
  const s = defaultState(at(2026, 12, 17, 9));
  assert.equal(rollover(s, at(2026, 12, 17, 22)), s);
});

test("a kept day grows the streak, a broken one resets it", () => {
  let s = defaultState(at(2026, 12, 17));
  s = rollover(s, at(2026, 12, 18));
  assert.equal(s.streak.count, 1);
  assert.equal(s.history.at(-1).kept, true);

  s = rollover(s, at(2026, 12, 19));
  assert.equal(s.streak.count, 2);

  s = { ...s, today: { ...s.today, shortsOpens: 9 } };
  s = rollover(s, at(2026, 12, 20));
  assert.equal(s.streak.count, 0);
  assert.equal(s.streak.best, 2);
});

test("the promise's study time must be met", () => {
  let s = defaultState(at(2026, 12, 17));
  s.promise = { text: "", studyMinutes: 60, shortsLimit: 5, madeAt: 0 };
  s.today.studyMinutes = 30;
  assert.equal(rollover(s, at(2026, 12, 18)).streak.count, 0);
  s.today.studyMinutes = 75;
  assert.equal(rollover(s, at(2026, 12, 18)).streak.count, 1);
});

test("skipped days break the streak", () => {
  let s = defaultState(at(2026, 12, 17));
  s = rollover(s, at(2026, 12, 18));
  assert.equal(s.streak.count, 1);
  s = rollover(s, at(2026, 12, 21));
  assert.equal(s.streak.count, 0);
  s = rollover(s, at(2026, 12, 22));
  assert.equal(s.streak.count, 1);
});

test("levels", () => {
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(49), 1);
  assert.equal(levelFor(50), 2);
  assert.equal(levelFor(200), 3);
  for (let l = 1; l < 20; l++) assert.equal(levelFor(xpForLevel(l)), l);
});
