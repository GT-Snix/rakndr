// What the dragon says when you click it. Add your own: keep them short,
// kind, and a little bit guilty. {opens} and {streak} get filled in.

export const LINES = {
  egg: [
    "...tap tap.",
    "Something inside moved.",
    "It's warm. It's waiting for you.",
  ],
  idle: [
    "I'm here. What are we working on?",
    "Just keeping you company.",
    "One thing at a time. I'll wait.",
  ],
  happy: [
    "Today feels like a good day.",
    "Look at us go.",
    "I like it when you're focused.",
  ],
  sad: [
    "I thought we had a deal.",
    "It's okay. We can still fix today.",
    "I saved you a spot next to me.",
  ],
  hungry: [
    "My tummy is rumbling. Study with me?",
    "Shorts don't taste like anything.",
    "A little focus would fill me right up.",
  ],
  petted: ["Hehe.", "Again!", "Right there. Yes. There."],
  eggPetted: ["The egg feels warmer.", "It wobbled! It knows you're here."],
};

// Each kind has a few lines of its own, said when it's just sitting there.
// They're all a bit deadpan, like the drawings.
export const SPECIES_LINES = {
  dragon: ["I'm not grumpy. This is my face.", "Dragons hoard gold. I hoard study minutes."],
  duckling: ["Quack. That's all I've got.", "I'm not judging you. My eyes just look like this."],
  tadpole: ["One day I'll have legs. One day you'll finish this.", "I swim in circles. You scroll in circles."],
  redpanda: ["I'm not plotting anything. Just study.", "If you open Shorts, I'm knocking something off the desk."],
  caterpillar: ["Slow is still moving.", "I'm going to be a butterfly. What are you going to be?"],
};

// Extra lines that only make sense in some situations.
const EXTRAS = [
  { when: (s) => s.today.shortsOpens > 0, line: "You've opened Shorts {opens} today." },
  { when: (s) => s.streak.count >= 2, line: "{streak} days in a row. Don't stop now." },
];

export function pickLine(pose, state, random = Math.random) {
  const petting = pose === "petted" || pose === "eggPetted";
  const extras = petting ? [] : EXTRAS.filter((e) => e.when(state)).map((e) => e.line);
  if (pose === "idle") extras.push(...(SPECIES_LINES[state.dragon?.species] ?? []));
  const lines = [...LINES[pose], ...extras];
  const opens = state.today.shortsOpens;
  return lines[Math.floor(random() * lines.length)]
    .replace("{opens}", opens === 1 ? "once" : `${opens} times`)
    .replace("{streak}", state.streak.count);
}
