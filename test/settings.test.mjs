import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSettings, exportData, isQuiet, parseSites, QUIET_MAX } from "../src/core/settings.js";
import { defaultState, normalize } from "../src/core/state.js";

test("quiet sites accept links, junk and duplicates", () => {
  assert.deepEqual(
    parseSites("https://docs.google.com/document/d/1\nwww.Example.com, meet.google.com:443  *.slack.com\nnot a site!\nexample.com"),
    ["docs.google.com", "example.com", "meet.google.com", "slack.com"],
  );
  assert.deepEqual(parseSites(""), []);
  assert.equal(parseSites(Array.from({ length: 80 }, (_, i) => `s${i}.com`).join(" ")).length, QUIET_MAX);
});

test("a quiet site covers its subdomains, not lookalikes", () => {
  const sites = ["google.com", "x.org"];
  assert.ok(isQuiet("docs.google.com", sites));
  assert.ok(isQuiet("www.google.com", sites));
  assert.ok(isQuiet("x.org", sites));
  assert.ok(!isQuiet("notgoogle.com", sites));
  assert.ok(!isQuiet("x.org.evil.com", sites));
  assert.ok(!isQuiet("anything.com", []));
});

test("settings from messages are checked", () => {
  assert.deepEqual(cleanSettings({ hidden: true, size: "huge", mode: "roam", shortsLimit: 7, extra: 1 }), { hidden: true, mode: "roam", shortsLimit: 7 });
  assert.deepEqual(cleanSettings({ shortsLimit: -1, notifications: "yes" }), {});
  assert.deepEqual(cleanSettings({ spot: { x: 3, y: -1 } }), { spot: { x: 1, y: 0 } });
  assert.deepEqual(cleanSettings({ quietSites: ["https://a.com/x", "??"] }), { quietSites: ["a.com"] });
  assert.deepEqual(cleanSettings(null), {});
});

test("old saved states get the new setting", () => {
  const old = defaultState(0);
  delete old.settings.quietSites;
  assert.deepEqual(normalize(old, 0).settings.quietSites, []);
});

test("the download is the state and nothing else", () => {
  const out = JSON.parse(exportData(defaultState(0), 0));
  assert.equal(out.app, "rakndr");
  assert.equal(out.state.dragon.stage, "egg");
  assert.doesNotMatch(JSON.stringify(out), /rakndr-key|secret/);
});
