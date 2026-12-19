import { test } from "node:test";
import assert from "node:assert/strict";
import { EGG, PALETTES, POSES, SIZE, poseFor } from "../src/art/dragon.js";
import { defaultState } from "../src/core/state.js";

test("every frame is 24x24, has a duration, and uses only palette colours", () => {
  for (const [skin, palette] of Object.entries(PALETTES)) {
    for (const [name, pose] of Object.entries(POSES)) {
      for (const [frame, ms] of pose) {
        assert.ok(ms > 0, name);
        assert.equal(frame.length, SIZE, name);
        for (const row of frame) {
          assert.equal(row.length, SIZE, name);
          for (const ch of row) assert.ok(ch === "." || palette[ch], `${skin}/${name}: no colour for "${ch}"`);
        }
      }
    }
  }
});

test("the egg is 16x14, so it fits the toolbar icon", () => {
  assert.equal(EGG.length, 14);
  for (const row of EGG) assert.equal(row.length, 16);
});

test("poseFor follows how the dragon feels", () => {
  const egg = defaultState(0).dragon;
  const dragon = { ...egg, stage: "hatchling" };
  assert.equal(poseFor(egg), "egg");
  assert.equal(poseFor(dragon), "idle");
  assert.equal(poseFor({ ...dragon, mood: 90 }), "happy");
  assert.equal(poseFor({ ...dragon, mood: 20 }), "sad");
  assert.equal(poseFor({ ...dragon, mood: 90, hunger: 80 }), "hungry");
});
