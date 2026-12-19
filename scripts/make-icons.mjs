// Draws the toolbar icons from the egg in src/art/dragon.js.
//   npm run icons
import { writeFileSync } from "node:fs";
import { EGG, PALETTES } from "../src/art/dragon.js";
import { png } from "./png.mjs";

const blank = ".".repeat(16);
const art = [blank, ...EGG, blank]; // 16x16
for (const size of [16, 32, 48, 128]) {
  writeFileSync(new URL(`../src/icons/icon-${size}.png`, import.meta.url), png(art, PALETTES.moss, size / 16));
}
console.log("icons written to src/icons");
