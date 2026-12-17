// Draws the toolbar icons as pixel art and writes them as PNGs.
// Placeholder egg until the dragon art lands. No dependencies.
//   node scripts/make-icons.mjs

import { writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "icons");

// 16x16 egg. . = clear, o = outline, s = shell, h = shade, w = shine, g = spot
const art = [
  "................",
  "......oooo......",
  ".....owwsso.....",
  "....owwsssso....",
  "....owssgsso....",
  "...osssggssso...",
  "...osssssssso...",
  "..osgsssssshho..",
  "..osggssssshho..",
  "..osssssgsshho..",
  "..ossssggshhho..",
  "..ohsssssshhho..",
  "...ohhsshhhho...",
  "....ohhhhhho....",
  ".....oooooo.....",
  "................",
];

const palette = {
  ".": [0, 0, 0, 0],
  o: [58, 40, 30, 255],
  s: [236, 222, 190, 255],
  h: [196, 172, 128, 255],
  w: [255, 250, 236, 255],
  g: [111, 160, 96, 255],
};

function png(size) {
  const scale = size / 16;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // no filter
    for (let x = 0; x < size; x++) {
      const ch = art[Math.floor(y / scale)][Math.floor(x / scale)];
      const px = palette[ch] ?? palette["."];
      Buffer.from(px).copy(raw, y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [16, 32, 48, 128]) {
  writeFileSync(join(out, `icon-${size}.png`), png(size));
}
console.log("icons written to src/icons");
