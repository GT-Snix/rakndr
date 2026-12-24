// Draws every pose of every creature into docs/sheet-<species>.png,
// one pose per row, plus docs/cast.png with all of them side by side.
//   npm run sheet
import { writeFileSync } from "node:fs";
import { SIZE, SPECIES, posesFor } from "../src/art/pets.js";
import { png } from "./png.mjs";

const GAP = 2;
const BG = "#f7f3ea";

// Frames can use different palettes (the egg has its own), so give each
// colour a one-character key of its own for the PNG writer.
function sheet(frameRows) {
  const keys = new Map(), palette = {};
  const key = (color) => {
    if (!keys.has(color)) {
      const k = String.fromCharCode(0x100 + keys.size);
      keys.set(color, k);
      palette[k] = color;
    }
    return keys.get(color);
  };
  const cols = Math.max(...frameRows.map((r) => r.length));
  const width = cols * (SIZE + GAP) + GAP;
  const rows = [];
  const blank = () => ".".repeat(width);
  for (let i = 0; i < GAP; i++) rows.push(blank());
  for (const frames of frameRows) {
    for (let y = 0; y < SIZE; y++) {
      let line = ".".repeat(GAP);
      for (const f of frames) line += [...f.rows[y]].map((ch) => (ch === "." ? "." : key(f.pal[ch]))).join("") + ".".repeat(GAP);
      rows.push(line.padEnd(width, "."));
    }
    for (let i = 0; i < GAP; i++) rows.push(blank());
  }
  return { rows, palette };
}

for (const species of SPECIES) {
  const { rows, palette } = sheet(Object.values(posesFor(species)).map((p) => p.map(([f]) => f)));
  writeFileSync(new URL(`../docs/sheet-${species}.png`, import.meta.url), png(rows, palette, 4, BG));
}
const { rows, palette } = sheet([SPECIES.map((s) => posesFor(s).idle[0][0])]);
writeFileSync(new URL("../docs/cast.png", import.meta.url), png(rows, palette, 6, BG));
console.log(`docs/sheet-*.png for ${SPECIES.join(", ")}, and docs/cast.png`);
