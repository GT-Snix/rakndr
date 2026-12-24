import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { MARGIN, placeCard, toPixels, toSpot } from "../src/core/place.js";
import { LINES, pickLine } from "../src/core/lines.js";
import { posesFor, poseFor } from "../src/art/pets.js";
const POSES = posesFor("dragon");
import { PET_COOLDOWN_MS, defaultState, normalize, pet } from "../src/core/state.js";
import { bundle } from "../scripts/bundle.mjs";

const view = { width: 1000, height: 600 };

test("the default spot is the bottom right corner", () => {
  const { spot } = defaultState(0).settings;
  assert.deepEqual(toPixels(spot, view, 96), { left: 1000 - 96 - MARGIN, top: 600 - 96 - MARGIN });
});

test("spots survive a round trip and never leave the window", () => {
  const px = { left: 300, top: 200 };
  assert.deepEqual(toPixels(toSpot(px, view, 96), view, 96), px);
  assert.deepEqual(toSpot({ left: -500, top: 9000 }, view, 96), { x: 0, y: 1 });
  const tiny = toPixels({ x: 1, y: 1 }, { width: 50, height: 50 }, 96);
  assert.deepEqual(tiny, { left: MARGIN, top: MARGIN });
});

test("the card sits above the dragon, or below when there's no room", () => {
  const card = { width: 248, height: 220 };
  assert.ok(placeCard({ left: 890, top: 490 }, 96, card, view).top + card.height <= 490);
  assert.ok(placeCard({ left: 400, top: 20 }, 96, card, view).top >= 20 + 96);
  const corner = placeCard({ left: 892, top: 492 }, 96, card, view);
  assert.ok(corner.left + card.width <= view.width - MARGIN);
});

test("there's something to say in every mood", () => {
  const state = defaultState(0);
  const egg = state.dragon, hatched = { ...egg, stage: "hatchling" };
  const feelings = [egg, hatched, { ...hatched, mood: 90 }, { ...hatched, mood: 10 }, { ...hatched, hunger: 90 }];
  for (const pose of [...feelings.map(poseFor), "petted", "eggPetted"]) {
    assert.ok(POSES[pose] && LINES[pose]?.length, pose);
    assert.ok(pickLine(pose, state));
  }
  state.today.shortsOpens = 1;
  assert.equal(pickLine("idle", state, () => 0.999), "You've opened Shorts once today.");
});

test("petting helps once a minute and tops out", () => {
  const now = 1e12, s = pet(defaultState(now), now);
  assert.equal(s.dragon.mood, 72);
  assert.equal(pet(s, now + 1000), s);
  assert.equal(pet(s, now + PET_COOLDOWN_MS).dragon.mood, 74);
  assert.equal(pet({ ...s, dragon: { ...s.dragon, mood: 100 } }, now + PET_COOLDOWN_MS).dragon.mood, 100);
});

test("settings saved before Day 3 get a spot", () => {
  assert.deepEqual(normalize({ settings: { corner: "bottom-right" } }, 0).settings.spot, { x: 1, y: 1 });
});

test("the content script bundles into one plain script", () => {
  const code = bundle(fileURLToPath(new URL("../src/content/dragon.js", import.meta.url)));
  assert.doesNotMatch(code, /^(import|export) /m);
});
