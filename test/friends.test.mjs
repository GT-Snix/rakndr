import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addFriend, applyEvents, checkEvent, codeFor, parseCode, ranking, readSummary, removeFriend, signEvent, summary,
  summaryEvent, weekStats, KIND,
} from "../src/core/friends.js";
import { publicKey, randomSecret, toHex } from "../src/core/schnorr.js";
import { defaultState, rollover } from "../src/core/state.js";

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const now = at(2026, 12, 24);

function person(name, study = 0) {
  const secret = toHex(randomSecret());
  const pubkey = toHex(publicKey(Uint8Array.from(secret.match(/../g), (h) => parseInt(h, 16))));
  let s = defaultState(now);
  s = { ...s, dragon: { ...s.dragon, name, stage: "hatchling" }, today: { ...s.today, studyMinutes: study },
    friends: { ...s.friends, on: true, pubkey, code: codeFor(pubkey) } };
  return { secret, pubkey, state: s, code: s.friends.code };
}

test("friend codes", () => {
  assert.equal(codeFor("f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9"), "Z4R8M-0CJB3");
  assert.equal(parseCode(" z4r8m 0cjb3 "), "Z4R8M-0CJB3");
  assert.equal(parseCode("Z4R8M-OCJB3"), "Z4R8M-0CJB3", "O for 0");
  assert.equal(parseCode("Z4R8M-0CJBU"), null, "U isn't used");
  assert.equal(parseCode("Z4R8M"), null);
});

test("the week adds up the last seven days", () => {
  let s = defaultState(at(2026, 12, 10));
  for (let d = 10; d <= 24; d++) {
    s.today.studyMinutes = 10;
    s.today.shortsOpens = 1;
    s = rollover(s, at(2026, 12, d + 1));
  }
  s.today.studyMinutes = 5; // the 25th
  const w = weekStats(s, at(2026, 12, 25));
  assert.equal(w.study, 6 * 10 + 5);
  assert.equal(w.shorts, 6);
  assert.equal(w.days, 7);
  assert.equal(w.kept, 6);
});

test("what friends see is only the summary", () => {
  const { state } = person("Ember", 40);
  const sum = summary(state, now);
  assert.deepEqual(Object.keys(sum).sort(), ["best", "level", "name", "species", "stage", "streak", "v", "week"]);
  assert.equal(sum.week.study, 40);
});

test("adding and removing friends", () => {
  const me = person("Ember"), them = person("Pip");
  let r = addFriend(me.state, { code: them.code.toLowerCase(), nick: "  Sam " }, now);
  assert.equal(r.state.friends.list[0].nick, "Sam");
  assert.match(addFriend(r.state, { code: them.code }, now).error, /already/);
  assert.match(addFriend(me.state, { code: me.code }, now).error, /own code/);
  assert.match(addFriend(me.state, { code: "hello" }, now).error, /friend code/);
  assert.equal(removeFriend(r.state, them.code).friends.list.length, 0);
});

test("a friend's summary is read only if it's really theirs", async () => {
  const me = person("Ember"), them = person("Pip", 90), faker = person("Liar", 999);
  const list = addFriend(me.state, { code: them.code }, now).state.friends.list;
  const real = await summaryEvent(them.secret, them.state, now);
  assert.ok(await checkEvent(real));
  // Someone else claims their code in the tag.
  const fake = await signEvent(faker.secret, faker.pubkey,
    { kind: KIND, tags: [["d", "rakndr"], ["c", them.code]], content: JSON.stringify(summary(faker.state, now)) }, now + 5000);
  // Or edits the real one.
  const edited = { ...real, content: real.content.replace('"study":90', '"study":900') };
  const got = await applyEvents(list, [fake, edited, real]);
  assert.equal(got[0].stats.week.study, 90);
  assert.equal(got[0].stats.name, "Pip");
  assert.equal(got[0].pubkey, them.pubkey, "key pinned");
  // A newer real one replaces it; an older one doesn't.
  const newer = await summaryEvent(them.secret, { ...them.state, today: { ...them.state.today, studyMinutes: 120 } }, now + 60_000);
  const older = await summaryEvent(them.secret, { ...them.state, today: { ...them.state.today, studyMinutes: 1 } }, now - 60_000);
  const again = await applyEvents(got, [older, newer]);
  assert.equal(again[0].stats.week.study, 120);
});

test("stopping sharing shows as stopped", async () => {
  const me = person("Ember"), them = person("Pip", 90);
  const list = addFriend(me.state, { code: them.code }, now).state.friends.list;
  const off = await summaryEvent(them.secret, them.state, now, { off: true });
  assert.deepEqual((await applyEvents(list, [off]))[0].stats, { off: true });
});

test("odd summaries are cleaned up", () => {
  assert.equal(readSummary("not json"), null);
  const s = readSummary(JSON.stringify({ name: "x".repeat(50), level: -3, week: { study: 1e9, kept: 99 }, stage: "<b>" }));
  assert.equal(s.name.length, 20);
  assert.equal(s.level, 1);
  assert.equal(s.week.study, 7 * 24 * 60);
  assert.equal(s.week.kept, 7);
  assert.equal(s.stage, "egg");
});

test("the leaderboard puts the best week first, then people with no numbers", async () => {
  const me = person("Ember", 50), a = person("A", 90), b = person("B", 20);
  let s = me.state;
  for (const p of [a, b]) s = addFriend(s, { code: p.code }, now).state;
  s = addFriend(s, { code: person("C").code, nick: "Waiting" }, now).state;
  const list = await applyEvents(s.friends.list, [await summaryEvent(a.secret, a.state, now), await summaryEvent(b.secret, b.state, now)]);
  const rows = ranking({ ...s, friends: { ...s.friends, list } }, now);
  assert.deepEqual(rows.map((r) => r.label), ["A", "You", "B", "Waiting"]);
});
