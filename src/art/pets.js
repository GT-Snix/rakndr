// All of Rakndr's pixel art and its animations.
//
// The creatures are drawings imported from art/source/ (see src/art/cast.js
// and scripts/make-cast.mjs). Their moods are made from the one drawing:
// the eyes close, droop or turn into happy arcs, the body bobs, hops or
// shakes, and small extras (hearts, tears, sparkles) are drawn on top.
// The egg is drawn by hand, as text: one letter is one pixel.

import { CAST } from "./cast.js";

export const SIZE = 48;          // every frame is 48x48
export const SPECIES = Object.keys(CAST);
export const facing = (species) => CAST[species]?.facing ?? "right";

// Extra colours every creature can use, on top of its own palette.
const OVERLAY_COLORS = {
  H: "#e8938a", // hearts
  T: "#7cc4e8", // tears, sweat
  S: "#ffd75e", // sparkles
  W: "#fffaec", // shine
};

export const EGG_PALETTE = {
  o: "#2e2a26", // outline
  g: "#6fa060", // spots
  c: "#f0e2bf", // shell
  h: "#cbb184", // shell in shade
  w: "#fffaec", // shine
  ...OVERLAY_COLORS,
};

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

const HEART = ["HH.HH", "HHHHH", ".HHH.", "..H.."];
const SPARK = ["..S..", ".SSS.", "SSWSS", ".SSS.", "..S.."];
const CRACK_1 = [[10, 14, ["o...", ".o.o", "..o."]]];
const CRACK_2 = [[8, 15, ["o...o...", ".o.o.o.o", "..o...o."]]];
const CRACK_3 = [[6, 13, ["o.....o...", ".o...o.o..", "..o.o...o.", "...o.....o"]], [9, 18, ["o.o", ".o."]]];

const empty = () => Array.from({ length: SIZE }, () => Array(SIZE).fill("."));

// Stack patches onto a frame. "." never paints; anything off the edge is dropped.
function paint(grid, x, y, rows) {
  rows.forEach((row, dy) => [...row].forEach((ch, dx) => {
    const px = x + dx, py = y + dy;
    if (ch !== "." && px >= 0 && px < SIZE && py >= 0 && py < SIZE) grid[py][px] = ch;
  }));
  return grid;
}

const done = (grid, pal) => ({ rows: grid.map((r) => r.join("")), pal });

// --- the egg -----------------------------------------------------------------

// The egg is drawn at 24x24 and shown twice as big, to match the creatures.
function egg(dx = 0, extras = []) {
  const small = Array.from({ length: 24 }, () => Array(24).fill("."));
  paint(small, 4 + dx, 10, EGG);
  for (const [x, y, rows] of extras) paint(small, x, y, rows);
  const grid = empty();
  small.forEach((row, y) => row.forEach((ch, x) => {
    if (ch === ".") return;
    for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) grid[y * 2 + oy][x * 2 + ox] = ch;
  }));
  return done(grid, EGG_PALETTE);
}
const eggWith = (dx, extras, sparks = []) => {
  const f = egg(dx, extras);
  const grid = f.rows.map((r) => [...r]);
  for (const [x, y] of sparks) paint(grid, x, y, SPARK);
  return done(grid, EGG_PALETTE);
};

// --- the creatures -------------------------------------------------------------

// Eyes: "open" as drawn, "closed" (a line), "happy" (an arc), "droopy" (top half shut).
function withEyes(rows, c, eyes) {
  if (eyes === "open") return rows;
  const grid = rows.map((r) => [...r]);
  for (const [x, y, w, h] of c.eyes) {
    const isEye = (px, py) => c.eyeColors.includes(grid[py]?.[px]);
    const shut = eyes === "droopy" ? Math.ceil(h / 2) : h;
    for (let py = y; py < y + shut; py++) for (let px = x; px < x + w; px++) if (isEye(px, py)) grid[py][px] = c.lid;
    const bottom = y + h - 1;
    if (eyes === "closed") for (let px = x; px < x + w; px++) grid[bottom][px] = "o";
    if (eyes === "happy") {
      grid[bottom][x] = grid[bottom][x + w - 1] = "o";
      for (let px = x + 1; px < x + w - 1; px++) grid[Math.max(y, bottom - 1)][px] = "o";
    }
  }
  return grid;
}

// The creature on a 48x48 frame, standing on the bottom, centred.
function creature(species, { eyes = "open", dy = 0, dx = 0, extras = [] } = {}) {
  const c = CAST[species];
  const art = withEyes(c.rows, c, eyes);
  const w = art[0].length, h = art.length;
  const left = Math.floor((SIZE - w) / 2) + dx, top = SIZE - 1 - h + dy;
  const grid = empty();
  paint(grid, left, top, art.map((r) => (Array.isArray(r) ? r.join("") : r)));
  // Extras are placed relative to the first eye.
  const [ex, ey, ew, eh] = c.eyes[0];
  const at = { eye: [left + ex, top + ey], eyeEnd: [left + ex + ew, top + ey + eh], top, left, w, h };
  for (const extra of extras) {
    const [x, y, rows] = extra(at);
    paint(grid, x, y, rows);
  }
  return done(grid, { ...c.palette, ...OVERLAY_COLORS });
}

const heart = (rise) => (at) => [at.left + Math.floor(at.w / 2) - 2, Math.max(0, at.top - 6 - rise), HEART];
const tear = (fall) => (at) => [at.eye[0] + 1, at.eyeEnd[1] + fall, ["T", "T"]];
const sweat = (at) => [at.eye[0] + 1, Math.max(0, at.eye[1] - 7), [".T", "TT"]]; // above the eyes
const sparkle = (x, y) => (at) => [at.left + x, at.top + y, SPARK];

const cache = new Map();

// Every pose for one species: a list of [frame, milliseconds] that loops.
export function posesFor(species = "dragon") {
  if (!CAST[species]) species = "dragon";
  if (cache.has(species)) return cache.get(species);
  const f = (o) => creature(species, o);
  const poses = {
    egg: [[egg(), 2400], [egg(-1), 110], [egg(), 80], [egg(1), 110], [egg(), 80], [egg(-1), 110]],
    eggPetted: [
      [eggWith(-1, [[10, 4, ["H.H", "HHH", ".H."]]]), 160],
      [eggWith(1, [[11, 3, ["H.H", "HHH", ".H."]]]), 160],
      [eggWith(-1, [[12, 2, ["H.H", "HHH", ".H."]]]), 160],
      [eggWith(1, [[11, 1, ["H.H", "HHH", ".H."]]]), 160],
    ],
    // Played once, the moment the egg hatches. Ends on the new creature.
    hatch: [
      [egg(0, CRACK_1), 600], [egg(-1, CRACK_1), 90], [egg(1, CRACK_1), 90], [egg(0, CRACK_1), 400],
      [egg(0, CRACK_2), 500], [egg(-1, CRACK_2), 80], [egg(1, CRACK_2), 80], [egg(-1, CRACK_2), 80], [egg(1, CRACK_2), 80],
      [egg(0, [...CRACK_2, ...CRACK_3]), 600], [egg(-1, [...CRACK_2, ...CRACK_3]), 70], [egg(1, [...CRACK_2, ...CRACK_3]), 70],
      [eggWith(0, [...CRACK_2, ...CRACK_3], [[6, 8], [36, 4], [2, 26], [40, 22], [21, 0]]), 140],
      [f({ eyes: "happy", dy: -3, extras: [sparkle(-4, 2), sparkle(36, -2)] }), 400],
      [f({ eyes: "happy" }), 250],
      [f({ eyes: "happy", dy: -2 }), 250],
      [f({ eyes: "happy" }), 400],
      [f(), 1200],
    ],
    idle: [[f(), 1800], [f({ dy: 1 }), 900], [f(), 1400], [f({ eyes: "closed" }), 140], [f(), 1200], [f({ dy: 1 }), 900]],
    walk: [[f({ dy: -1 }), 160], [f(), 160], [f({ dy: -1 }), 160], [f({ dy: 1 }), 160]],
    happy: [
      [f({ eyes: "happy" }), 300], [f({ eyes: "happy", dy: -2 }), 200], [f({ eyes: "happy", dy: -3, extras: [sparkle(-4, 4)] }), 200],
      [f({ eyes: "happy", dy: -1 }), 200], [f({ eyes: "happy" }), 600],
    ],
    sad: [
      [f({ eyes: "droopy", dy: 1, extras: [tear(0)] }), 900],
      [f({ eyes: "droopy", dy: 1, extras: [tear(2)] }), 500],
      [f({ eyes: "droopy", dy: 1 }), 900],
      [f({ eyes: "closed", dy: 1 }), 160],
    ],
    hungry: [
      [f({ eyes: "droopy", extras: [sweat] }), 700], [f({ eyes: "droopy", dx: -1, extras: [sweat] }), 90],
      [f({ eyes: "droopy", dx: 1, extras: [sweat] }), 90], [f({ eyes: "droopy", dx: -1, extras: [sweat] }), 90],
      [f({ eyes: "droopy", extras: [sweat] }), 900],
    ],
    petted: [
      [f({ eyes: "happy", dy: 1, extras: [heart(0)] }), 320],
      [f({ eyes: "happy", extras: [heart(2)] }), 320],
      [f({ eyes: "happy", dy: 1, extras: [heart(4)] }), 320],
    ],
  };
  cache.set(species, poses);
  return poses;
}

// Which pose fits right now. Petting is momentary, so the caller asks for it.
export function poseFor(pet) {
  if (pet.stage === "egg") return "egg";
  if (pet.hunger >= 70) return "hungry";
  if (pet.mood <= 35) return "sad";
  if (pet.mood >= 80) return "happy";
  return "idle";
}

export function drawFrame(ctx, frame) {
  ctx.clearRect(0, 0, SIZE, SIZE);
  frame.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ".") return;
    ctx.fillStyle = frame.pal[ch];
    ctx.fillRect(x, y, 1, 1);
  }));
}

// Plays a pose on a 48x48 canvas (scale it up with CSS). Returns a stop function.
// With `once`, plays it through one time and then calls `done`.
export function play(canvas, pose, species, { once = false, done: finished } = {}) {
  const ctx = canvas.getContext("2d");
  const frames = posesFor(species)[pose];
  const still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let i = 0, timer;
  if (once && still) {
    drawFrame(ctx, frames.at(-1)[0]);
    timer = setTimeout(() => finished?.(), 1500);
    return () => clearTimeout(timer);
  }
  const step = () => {
    const [frame, ms] = frames[i];
    drawFrame(ctx, frame);
    i += 1;
    if (once && i === frames.length) { timer = setTimeout(() => finished?.(), ms); return; }
    i %= frames.length;
    if (!still) timer = setTimeout(step, ms);
  };
  step();
  return () => clearTimeout(timer);
}
