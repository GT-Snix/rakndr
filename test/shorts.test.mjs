import { test } from "node:test";
import assert from "node:assert/strict";
import { ordinal, question, shortsId } from "../src/core/shorts.js";
import { LEAVE_REWARD_COOLDOWN_MS, defaultState, leftShorts, rollover, shortsOpened, shortsSwiped } from "../src/core/state.js";

test("spots Shorts addresses, and only those", () => {
  assert.equal(shortsId("https://www.youtube.com/shorts/abc123XYZ_-"), "abc123XYZ_-");
  assert.equal(shortsId("https://m.youtube.com/shorts/abc123?feature=share"), "abc123");
  assert.equal(shortsId("https://youtube.com/shorts/abc123"), "abc123");
  assert.equal(shortsId("https://www.youtube.com/watch?v=abc123"), null);
  assert.equal(shortsId("https://www.youtube.com/feed/shorts"), null);
  assert.equal(shortsId("https://www.youtube.com/shorts/"), null);
  assert.equal(shortsId("https://evil.example/www.youtube.com/shorts/abc123"), null);
  assert.equal(shortsId("https://www.youtube.com.evil.example/shorts/abc123"), null);
});

test("ordinals", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(ordinal),
    ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st", "111th"]);
});

test("the question changes with how many times you've come back", () => {
  const ask = (opens) => question("open", { opens, limit: 5, swiped: 0 }).detail;
  assert.equal(ask(1), "First time on Shorts today.");
  assert.equal(ask(3), "That's the 3rd time today. You said 5 at most.");
  assert.match(ask(5), /last one you promised/);
  assert.equal(ask(7), "That's the 7th time today. You said 5.");
  assert.equal(question("time-up", { swiped: 1 }).detail, "You watched one Short this visit.");
  assert.equal(question("one-done", {}).title, "That was one.");
});

test("opening Shorts costs more once you're past your limit", () => {
  let s = defaultState(0);
  s = shortsOpened(s);
  assert.equal(s.today.shortsOpens, 1);
  assert.equal(s.today.shortsSwiped, 1);
  assert.equal(s.dragon.mood, 68);
  s = { ...s, today: { ...s.today, shortsOpens: 5 } };
  s = shortsOpened(s);
  assert.equal(s.dragon.mood, 60);
  assert.equal(s.dragon.hunger, 28);
});

test("swiping makes the dragon hungrier, never past 100", () => {
  let s = defaultState(0);
  for (let i = 0; i < 200; i++) s = shortsSwiped(s);
  assert.equal(s.today.shortsSwiped, 200);
  assert.equal(s.dragon.hunger, 100);
});

test("leaving is rewarded once per 10 minutes", () => {
  const now = 1e12;
  let s = leftShorts(defaultState(now), now);
  assert.equal(s.dragon.xp, 5);
  assert.equal(s.today.xpEarned, 5);
  s = leftShorts(s, now + 1000);
  assert.equal(s.dragon.xp, 5);
  assert.equal(s.today.shortsLeft, 2);
  assert.equal(leftShorts(s, now + LEAVE_REWARD_COOLDOWN_MS).dragon.xp, 10);
});

test("Shorts counts start fresh each day", () => {
  const day = (d) => new Date(2026, 11, d, 12).getTime();
  let s = shortsOpened(defaultState(day(21)));
  s = rollover(s, day(22));
  assert.equal(s.today.shortsOpens, 0);
  assert.equal(s.history.at(-1).shortsOpens, 1);
});
