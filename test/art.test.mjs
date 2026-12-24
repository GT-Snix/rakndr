import { test } from "node:test";
import assert from "node:assert/strict";
import { EGG, SIZE, SPECIES, facing, posesFor, poseFor } from "../src/art/pets.js";
import { SPECIES_IDS, aNoun, callIt, nounFor, pickSpecies } from "../src/core/species.js";
import { CAST } from "../src/art/cast.js";
import { defaultState, normalize } from "../src/core/state.js";
import { finishFocus, startFocus } from "../src/core/focus.js";

const POSE_NAMES = ["egg", "eggPetted", "hatch", "idle", "walk", "happy", "sad", "hungry", "petted"];

test("every creature has every pose, 48x48, in its own colours", () => {
  for (const species of SPECIES) {
    const poses = posesFor(species);
    assert.deepEqual(Object.keys(poses).sort(), [...POSE_NAMES].sort(), species);
    for (const [name, frames] of Object.entries(poses)) {
      for (const [frame, ms] of frames) {
        assert.ok(ms > 0, `${species}/${name}`);
        assert.equal(frame.rows.length, SIZE, `${species}/${name}`);
        for (const row of frame.rows) {
          assert.equal(row.length, SIZE, `${species}/${name}`);
          for (const ch of row) assert.ok(ch === "." || frame.pal[ch], `${species}/${name}: no colour for "${ch}"`);
        }
      }
    }
  }
});

test("moods really change the face", () => {
  for (const species of SPECIES) {
    const p = posesFor(species);
    const open = p.idle[0][0].rows.join("\n");
    assert.notEqual(p.idle[3][0].rows.join("\n"), open, `${species} blinks`);
    assert.notEqual(p.happy[0][0].rows.join("\n"), open, `${species} smiles`);
    assert.notEqual(p.sad[0][0].rows.join("\n"), open, `${species} droops`);
  }
});

test("eye boxes sit on the eyes", () => {
  for (const [species, c] of Object.entries(CAST)) {
    for (const [x, y, w, h] of c.eyes) {
      let eye = 0;
      for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) if (c.eyeColors.includes(c.rows[py]?.[px])) eye++;
      assert.ok(eye >= 2, `${species} eye at ${x},${y}`);
    }
    assert.ok(["left", "right"].includes(facing(species)));
    assert.ok(c.rows.length <= SIZE && c.rows[0].length <= SIZE, `${species} fits in ${SIZE}x${SIZE}`);
  }
});

test("the art and the names agree on who exists", () => {
  assert.deepEqual([...SPECIES].sort(), [...SPECIES_IDS].sort());
});

test("the egg is 16x14, so it fits the toolbar icon", () => {
  assert.equal(EGG.length, 14);
  for (const row of EGG) assert.equal(row.length, 16);
});

test("poseFor follows how it feels", () => {
  const egg = defaultState(0).dragon;
  const pet = { ...egg, stage: "hatchling", species: "duckling" };
  assert.equal(poseFor(egg), "egg");
  assert.equal(poseFor(pet), "idle");
  assert.equal(poseFor({ ...pet, mood: 90 }), "happy");
  assert.equal(poseFor({ ...pet, mood: 20 }), "sad");
  assert.equal(poseFor({ ...pet, mood: 90, hunger: 80 }), "hungry");
});

test("the egg decides who hatches", () => {
  const now = 1_000_000;
  const hatch = (r) => finishFocus(startFocus(defaultState(now), 25, now), now + 25 * 60_000, { random: () => r }).state.dragon;
  assert.equal(hatch(0).species, SPECIES_IDS[0]);
  assert.equal(hatch(0.999).species, SPECIES_IDS.at(-1));
  const seen = new Set(Array.from({ length: 200 }, () => pickSpecies()));
  assert.equal(seen.size, SPECIES_IDS.length, "all of them can come out");
  assert.equal(defaultState(now).dragon.species, null, "an egg is nobody yet");
});

test("anything hatched before there were five kinds is a dragon", () => {
  const old = defaultState(0);
  delete old.dragon.species;
  old.dragon.stage = "hatchling";
  assert.equal(normalize(old, 0).dragon.species, "dragon");
});

test("what to call it", () => {
  assert.equal(nounFor({ stage: "egg" }), "egg");
  assert.equal(nounFor({ stage: "hatchling", species: "redpanda" }), "red panda cub");
  assert.equal(callIt({ stage: "hatchling", species: "tadpole", name: null }), "Your tadpole");
  assert.equal(callIt({ stage: "hatchling", species: "tadpole", name: "Bloop" }), "Bloop");
  assert.equal(aNoun({ stage: "egg" }), "an egg");
  assert.equal(aNoun({ stage: "hatchling", species: "duckling" }), "a duckling");
});
