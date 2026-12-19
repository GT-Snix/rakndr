// Draws every frame of every pose into docs/dragon-sheet.png, one pose per row.
//   npm run sheet
import { writeFileSync } from "node:fs";
import { PALETTES, POSES, SIZE } from "../src/art/dragon.js";
import { png } from "./png.mjs";

const GAP = 2;
const poses = Object.values(POSES);
const cols = Math.max(...poses.map((p) => p.length));
const width = cols * (SIZE + GAP) + GAP;
const rows = [".".repeat(width), ".".repeat(width)];
for (const pose of poses) {
  for (let y = 0; y < SIZE; y++) {
    const cells = pose.map(([frame]) => frame[y] + ".".repeat(GAP)).join("");
    rows.push((".".repeat(GAP) + cells).padEnd(width, "."));
  }
  for (let i = 0; i < GAP; i++) rows.push(".".repeat(width));
}
writeFileSync(new URL("../docs/dragon-sheet.png", import.meta.url), png(rows, PALETTES.moss, 6, "#f7f3ea"));
console.log(`docs/dragon-sheet.png: ${Object.keys(POSES).join(", ")}`);
