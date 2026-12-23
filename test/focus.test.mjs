import { test } from "node:test";
import assert from "node:assert/strict";
import { finishFocus, focusLeftMs, formatLeft, passTime, startFocus } from "../src/core/focus.js";
import { defaultState, rollover } from "../src/core/state.js";
import { question } from "../src/core/shorts.js";

const MIN = 60_000, now = new Date(2026, 11, 22, 10).getTime();

test("a full session feeds the dragon and pays a bonus", () => {
  let s = startFocus(defaultState(now), 25, now);
  assert.equal(focusLeftMs(s, now + 5 * MIN), 20 * MIN);
  assert.equal(finishFocus(s, now + 10 * MIN).result, null, "not done yet");
  const { state, result } = finishFocus(s, now + 25 * MIN);
  assert.deepEqual(result, { complete: true, hatched: true, minutes: 25, xp: 35, levelUp: null });
  assert.equal(state.focus, null);
  assert.equal(state.today.studyMinutes, 25);
  assert.equal(state.dragon.hunger, 0);
  assert.equal(state.dragon.energy, 85);
  assert.equal(state.dragon.sessions, 1);
  assert.equal(state.dragon.stage, "hatchling", "the first finished session hatches the egg");
  assert.equal(state.dragon.hatchedAt, now + 25 * MIN);
  const again = finishFocus(startFocus(state, 25, now + 30 * MIN), now + 55 * MIN);
  assert.equal(again.result.hatched, false, "it only hatches once");
});

test("stopping early counts the minutes you did, with no bonus", () => {
  const s = startFocus(defaultState(now), 50, now);
  const { state, result } = finishFocus(s, now + 12.5 * MIN, { early: true });
  assert.deepEqual(result, { complete: false, hatched: false, minutes: 12, xp: 12, levelUp: null });
  assert.equal(state.dragon.mood, 67);
  assert.equal(state.dragon.sessions, 0);
  assert.equal(state.dragon.stage, "egg", "stopping early doesn't hatch it");
});

test("one session at a time, and lengths are kept sensible", () => {
  const s = startFocus(defaultState(now), 25, now);
  assert.equal(startFocus(s, 50, now), s);
  assert.equal(startFocus(defaultState(now), 1, now).focus.minutes, 5);
  assert.equal(startFocus(defaultState(now), 9999, now).focus.minutes, 180);
  assert.equal(startFocus(defaultState(now), "abc", now).focus.minutes, 25);
});

test("level ups are reported", () => {
  const s = startFocus(defaultState(now), 50, now);
  assert.equal(finishFocus(s, now + 50 * MIN).result.levelUp, 2);
});

test("time without study makes it hungry and tired, and a long absence is capped", () => {
  const s = defaultState(now);
  const hour = passTime(s, now + 60 * MIN).dragon;
  assert.equal(Math.round(hour.hunger), 24);
  assert.equal(Math.round(hour.energy), 57);
  const days = passTime(s, now + 72 * 60 * MIN).dragon;
  assert.equal(Math.round(days.hunger), 52);
});

test("hunger holds steady during a session", () => {
  const s = startFocus(defaultState(now), 50, now);
  assert.equal(passTime(s, now + 30 * MIN).dragon.hunger, 20);
});

test("mood drifts back toward 60", () => {
  const s = defaultState(now);
  s.dragon.mood = 100;
  assert.ok(passTime(s, now + 10 * MIN).dragon.mood < 100);
  s.dragon.mood = 10;
  assert.ok(passTime(s, now + 10 * MIN).dragon.mood > 10);
});

test("a kept day is worth 20 XP", () => {
  const s = defaultState(now);
  assert.equal(rollover(s, now + 24 * 60 * MIN).dragon.xp, 20);
});

test("the Shorts question mentions a running session", () => {
  const q = question("open", { opens: 1, limit: 5, swiped: 0, focusMinutesLeft: 12 });
  assert.equal(q.detail, "You're in a focus session, 12 minutes left. First time on Shorts today.");
});

test("formatLeft", () => {
  assert.equal(formatLeft(25 * MIN), "25:00");
  assert.equal(formatLeft(61_500), "1:02");
  assert.equal(formatLeft(0), "0:00");
});
