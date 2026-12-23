// All of Rakndr's pixel art, drawn as text: one letter is one pixel.
// Every finished frame is 24x24. Letters are looked up in a palette, so a new
// skin only needs new colours. See docs/ART.md for how to change things.

export const SIZE = 24;

export const PALETTES = {
  moss: {
    o: "#2e2a26", // outline
    g: "#6fa060", // scales
    d: "#4f7d48", // scales in shade
    l: "#93c47d", // scales in light
    c: "#f0e2bf", // belly, horns, shell
    h: "#cbb184", // belly and shell in shade
    w: "#fffaec", // shine
    e: "#1f1a17", // eyes
    a: "#e59a4a", // wings
    b: "#b96f30", // wings in shade
    p: "#e8938a", // cheeks, hearts
    r: "#a8443f", // mouth
    t: "#7cc4e8", // tears, drool
  },
};

// Symmetric parts are drawn as a left half and mirrored.
const mirror = (half) => half.map((row) => row + [...row].reverse().join(""));

const HEAD = mirror([
  "............",
  "....oo......",
  "....oco.....",
  "....occo....",
  ".....ochoooo",
  "....ooolllll",
  "...ollllllgg",
  "..olllgggggg",
  "..ollggggggg",
  "..olgggggggg",
  "..oggggggggg",
  "..oggggggggg",
  "..oggggggccc",
  "..odgggccccc",
  "...odggccccc",
  "....oooddddd",
]);

// Starts at row 15, just under the chin.
const BODY = mirror([
  "......oooooo",
  "......oggccc",
  ".....ogggccc",
  ".....oggcccc",
  ".....ogghhhh",
  ".....oggcccc",
  ".....oddhhhh",
  "....ocgcoooo",
  "....oooooo..",
]);

// Walking: the same body with one foot off the ground.
const liftFoot = (left) => BODY.map((row, i) => {
  if (i < 7) return row;
  const lifted = i === 7 ? "....oooooooo" : "............";
  return left ? lifted + row.slice(12) : row.slice(0, 12) + [...lifted].reverse().join("");
});

const WINGS_UP = mirror([
  "oo..........",
  "oao.........",
  "oaao........",
  "obaao.......",
  ".obaao......",
  "..obbo......",
  "...oo.......",
]);

const WINGS_DOWN = mirror([
  "..oo........",
  ".oaao.......",
  ".oaaao......",
  "obaaao......",
  "obabbo......",
  "obooo.......",
  ".o..........",
]);

const TAIL = [
  "...oo",
  "..oao",
  "...oo",
  "ooogo",
  "gggdo",
  "oooo.",
];
const TAIL_FLICK = [
  ".oo..",
  ".oao.",
  "..ogo",
  "ooogo",
  "gggdo",
  "oooo.",
];

export const EGG = [
  "......oooo......",
  ".....owwcco.....",
  "....owwcccco....",
  "....owccgcco....",
  "...occcggccco...",
  "...occcccccco...",
  "..ocgcccccchho..",
  "..ocggccccchho..",
  "..occcccgcchho..",
  "..occccggchhho..",
  "..ohccccchhhho..",
  "...ohhcchhhho...",
  "....ohhhhhho....",
  ".....oooooo.....",
];

// Faces are small patches placed on the head: [x, y, rows].
const both = (y, left, right = left) => [[5, y, left], [16, y, right]];
const CHEEKS = [[4, 12, ["pp"]], [18, 12, ["pp"]]];
const FACES = {
  open: [...both(8, ["eee", "ewe", "eee", "eee"]), [10, 13, ["o..o", ".oo."]]],
  blink: [...both(10, ["eee"]), [10, 13, ["o..o", ".oo."]]],
  happy: [...both(9, [".e.", "e.e"]), ...CHEEKS, [10, 13, ["oooo", "orro"]]],
  sad: [
    ...both(9, ["ddd", "ewe", "eee"]),
    [5, 7, ["..o", "oo."]], [16, 7, ["o..", ".oo"]],
    [10, 13, [".oo.", "o..o"]],
  ],
  hungry: [...both(9, ["ooo", "ewe", "eee"]), [10, 13, ["oooo", "orro"]]],
  petted: [...both(10, ["e.e", ".e."]), ...CHEEKS, [10, 13, ["o..o", ".oo."]]],
};

const HEART = ["p.p", "ppp", ".p."];
const CRACK_1 = [[10, 14, ["o...", ".o.o", "..o."]]];
const CRACK_2 = [[8, 15, ["o...o...", ".o.o.o.o", "..o...o."]]];
const CRACK_3 = [[6, 13, ["o.....o...", ".o...o.o..", "..o.o...o.", "...o.....o"]], [9, 18, ["o.o", ".o."]]];
// What's left of the egg once it hatches: the top of the shell, worn as a hat.
const SHELL_CAP = [[8, 1, ["o.o..o.o", "occoocco", "occccwco", "ohhhhhho"]]];
const SHELLS = SHELL_CAP;
const SPARKS = [[3, 4, ["w"]], [20, 3, ["w"]], [1, 11, ["w"]], [22, 10, ["w"]], [11, 0, ["w"]]];

// Stack patches onto an empty frame. "." never paints.
function compose(layers) {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill("."));
  for (const [x, y, rows] of layers) {
    rows.forEach((row, dy) => [...row].forEach((ch, dx) => {
      const px = x + dx, py = y + dy;
      if (ch !== "." && px >= 0 && px < SIZE && py >= 0 && py < SIZE) grid[py][px] = ch;
    }));
  }
  return grid.map((row) => row.join(""));
}

// dip moves the head down a pixel, which reads as breathing.
function dragon(face, { dip = 0, wings = WINGS_UP, wingY = 13, tail = TAIL, body = BODY, extra = [] } = {}) {
  return compose([
    [18, 17, tail],
    [0, wingY, wings],
    [0, 15, body],
    [0, dip, HEAD],
    ...FACES[face].map(([x, y, rows]) => [x, y + dip, rows]),
    ...extra,
  ]);
}

const egg = (dx = 0, extra = []) => compose([[4 + dx, 10, EGG], ...extra]);

// Each pose is a list of [frame, milliseconds] that loops.
export const POSES = {
  egg: [[egg(), 2400], [egg(-1), 110], [egg(), 80], [egg(1), 110], [egg(), 80], [egg(-1), 110]],
  eggPetted: [
    [egg(-1, [[10, 5, HEART]]), 160], [egg(1, [[11, 4, HEART]]), 160],
    [egg(-1, [[12, 3, HEART]]), 160], [egg(1, [[11, 2, HEART]]), 160],
  ],
  hatching: [[egg(0, CRACK_1), 500], [egg(-1, CRACK_1), 90], [egg(1, CRACK_1), 90], [egg(0, CRACK_2), 600]],
  // Played once, the moment the egg hatches. Ends on the new dragon.
  hatch: [
    [egg(0, CRACK_1), 600], [egg(-1, CRACK_1), 90], [egg(1, CRACK_1), 90], [egg(0, CRACK_1), 400],
    [egg(0, CRACK_2), 500], [egg(-1, CRACK_2), 80], [egg(1, CRACK_2), 80], [egg(-1, CRACK_2), 80], [egg(1, CRACK_2), 80],
    [egg(0, [...CRACK_2, ...CRACK_3]), 600], [egg(-1, [...CRACK_2, ...CRACK_3]), 70], [egg(1, [...CRACK_2, ...CRACK_3]), 70],
    [egg(0, [...CRACK_2, ...CRACK_3, ...SPARKS]), 120],
    [dragon("happy", { wingY: 12, extra: [...SHELLS, ...SPARKS] }), 500],
    [dragon("happy", { dip: 1, wings: WINGS_DOWN, wingY: 15, extra: SHELLS }), 300],
    [dragon("happy", { wingY: 12, extra: SHELLS }), 300],
    [dragon("open", { extra: SHELLS }), 1400],
  ],
  idle: [
    [dragon("open"), 900],
    [dragon("open", { dip: 1, tail: TAIL_FLICK }), 900],
    [dragon("open"), 900],
    [dragon("blink", { dip: 1 }), 140],
    [dragon("open", { dip: 1, tail: TAIL_FLICK }), 760],
  ],
  walk: [
    [dragon("open", { body: liftFoot(true) }), 180],
    [dragon("open", { dip: 1 }), 120],
    [dragon("open", { body: liftFoot(false), tail: TAIL_FLICK }), 180],
    [dragon("open", { dip: 1 }), 120],
  ],
  happy: [
    [dragon("happy", { wingY: 12, tail: TAIL_FLICK }), 260],
    [dragon("happy", { dip: 1, wings: WINGS_DOWN, wingY: 15 }), 260],
  ],
  sad: [
    [dragon("sad", { dip: 1, wings: WINGS_DOWN, wingY: 16, extra: [[5, 13, ["t"]]] }), 900],
    [dragon("sad", { dip: 1, wings: WINGS_DOWN, wingY: 16, extra: [[5, 14, ["t"]]] }), 500],
    [dragon("sad", { dip: 1, wings: WINGS_DOWN, wingY: 16 }), 700],
  ],
  hungry: [
    [dragon("hungry", { wings: WINGS_DOWN, wingY: 15, extra: [[13, 15, ["t"]]] }), 600],
    [dragon("hungry", { dip: 1, wings: WINGS_DOWN, wingY: 15, extra: [[13, 16, ["t", "t"]]] }), 600],
  ],
  petted: [
    [dragon("petted", { dip: 1, tail: TAIL_FLICK, extra: [[10, 1, HEART]] }), 320],
    [dragon("petted", { extra: [[12, 0, HEART]] }), 320],
  ],
};

// Which pose fits the dragon right now. Petting is momentary, so the caller asks for it.
export function poseFor(dragonState) {
  if (dragonState.stage === "egg") return "egg";
  if (dragonState.hunger >= 70) return "hungry";
  if (dragonState.mood <= 35) return "sad";
  if (dragonState.mood >= 80) return "happy";
  return "idle";
}

export function drawFrame(ctx, frame, palette = PALETTES.moss) {
  ctx.clearRect(0, 0, SIZE, SIZE);
  frame.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ".") return;
    ctx.fillStyle = palette[ch];
    ctx.fillRect(x, y, 1, 1);
  }));
}

// Loops a pose on a 24x24 canvas (scale it up with CSS). Returns a stop function.
// With `once`, plays it through one time and then calls `done`.
export function play(canvas, pose, palette, { once = false, done } = {}) {
  const ctx = canvas.getContext("2d");
  const frames = POSES[pose];
  const still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let i = 0, timer;
  if (once && still) {
    drawFrame(ctx, frames.at(-1)[0], palette);
    timer = setTimeout(() => done?.(), 1500);
    return () => clearTimeout(timer);
  }
  const step = () => {
    const [frame, ms] = frames[i];
    drawFrame(ctx, frame, palette);
    i += 1;
    if (once && i === frames.length) { timer = setTimeout(() => done?.(), ms); return; }
    i %= frames.length;
    if (!still) timer = setTimeout(step, ms);
  };
  step();
  return () => clearTimeout(timer);
}
