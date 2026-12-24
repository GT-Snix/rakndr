// Who can come out of the egg, and what to call them. The egg picks at
// random when it hatches. The drawings live in src/art/cast.js.

export const SPECIES_INFO = {
  dragon:      { noun: "dragon",        suggest: "Kajal" },
  duckling:    { noun: "duckling",      suggest: "Boots" },
  tadpole:     { noun: "tadpole",       suggest: "Bloop" },
  redpanda:    { noun: "red panda cub", suggest: "Ember" },
  caterpillar: { noun: "caterpillar",   suggest: "Sprout" },
};
export const SPECIES_IDS = Object.keys(SPECIES_INFO);

export function pickSpecies(random = Math.random) {
  return SPECIES_IDS[Math.min(SPECIES_IDS.length - 1, Math.floor(random() * SPECIES_IDS.length))];
}

// "dragon", "red panda cub", or "egg" before it hatches.
export function nounFor(pet) {
  if (!pet || pet.stage === "egg") return "egg";
  return SPECIES_INFO[pet.species]?.noun ?? "dragon";
}

// Its name, or "Your duckling" until it has one.
export const callIt = (pet) => pet?.name ?? `Your ${nounFor(pet)}`;

// "a red panda cub", "an egg"
export const aNoun = (pet) => (/^[aeiou]/.test(nounFor(pet)) ? "an " : "a ") + nounFor(pet);
