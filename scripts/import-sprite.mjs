// Turns a big "pixel art" PNG (like an upscaled drawing) into Rakndr's text
// art: finds the pixel grid, samples one colour per art pixel, merges close
// colours into a small palette, and prints a JS module to stdout.
//
//   node scripts/import-sprite.mjs drawing.png [--cells 44] > out.js
//
// Upscaled art is rarely on a perfect grid, so the result is worth a look
// (npm run sheet) and maybe a few hand fixes. No dependencies.

import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

export function decodePng(buffer) {
  let at = 8, width, height, depth, type, idat = [];
  while (at < buffer.length) {
    const len = buffer.readUInt32BE(at), name = buffer.toString("ascii", at + 4, at + 8);
    const data = buffer.subarray(at + 8, at + 8 + len);
    if (name === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; type = data[9]; }
    if (name === "IDAT") idat.push(data);
    at += 12 + len;
  }
  if (depth !== 8 || (type !== 6 && type !== 2)) throw new Error("only 8-bit RGB/RGBA PNGs");
  const bpp = type === 6 ? 4 : 3, stride = width * bpp, raw = inflateSync(Buffer.concat(idat));
  const px = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = new Uint8Array(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[x] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      px[o] = out[x * bpp]; px[o + 1] = out[x * bpp + 1]; px[o + 2] = out[x * bpp + 2]; px[o + 3] = bpp === 4 ? out[x * bpp + 3] : 255;
    }
    prev = out;
  }
  return { width, height, px };
}

// How strongly the colour changes across each column (or row) boundary.
function edgeProfile({ width, height, px }, vertical) {
  const n = vertical ? height : width, m = vertical ? width : height, prof = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < m; j += 2) {
      const a = vertical ? (i * width + j) * 4 : (j * width + i) * 4;
      const b = vertical ? ((i - 1) * width + j) * 4 : (j * width + i - 1) * 4;
      if (px[a + 3] < 128 && px[b + 3] < 128) continue;
      sum += Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]) + Math.abs(px[a + 3] - px[b + 3]);
    }
    prof[i] = sum;
  }
  return prof;
}

// The cell size and offset whose grid lines sit best on the colour edges.
function findGrid(prof, minCell = 12, maxCell = 34) {
  let best = { score: -1 };
  const total = prof.reduce((a, b) => a + b, 0) / prof.length;
  for (let cell = minCell; cell <= maxCell; cell += 0.125) {
    for (let off = 0; off < cell; off += 0.5) {
      let hit = 0, lines = 0;
      for (let x = off; x < prof.length; x += cell) {
        const i = Math.round(x);
        hit += Math.max(prof[i] ?? 0, prof[i - 1] ?? 0, prof[i + 1] ?? 0);
        lines++;
      }
      // Average edge strength on the grid lines, compared with everywhere.
      const score = hit / lines / total;
      if (score > best.score * 1.02 || (score > best.score * 0.98 && cell > best.cell)) best = { score, cell, off };
    }
  }
  return best;
}

const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export function sample(img, { cells } = {}) {
  let gx = findGrid(edgeProfile(img, false)), gy = findGrid(edgeProfile(img, true));
  if (cells) { gx = { cell: img.width / cells, off: 0 }; gy = gx; }
  const cols = Math.floor((img.width - gx.off) / gx.cell), rows = Math.floor((img.height - gy.off) / gy.cell);
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const line = [];
    for (let c = 0; c < cols; c++) {
      // The middle of the cell, away from blurry edges.
      const x0 = gx.off + c * gx.cell, y0 = gy.off + r * gy.cell;
      const colors = [];
      let opaque = 0, count = 0;
      for (let y = Math.round(y0 + gy.cell * 0.3); y < y0 + gy.cell * 0.7; y++) {
        for (let x = Math.round(x0 + gx.cell * 0.3); x < x0 + gx.cell * 0.7; x++) {
          const o = (y * img.width + x) * 4;
          count++;
          if (img.px[o + 3] >= 160) { opaque++; colors.push([img.px[o], img.px[o + 1], img.px[o + 2]]); }
        }
      }
      if (opaque < count / 2) { line.push(null); continue; }
      // The colour most of the cell agrees on.
      let best = colors[0], bestVotes = -1;
      for (const a of colors) {
        let votes = 0;
        for (const b of colors) if (dist(a, b) < 900) votes++;
        if (votes > bestVotes) { bestVotes = votes; best = a; }
      }
      line.push(best);
    }
    grid.push(line);
  }
  return { grid, cell: [gx.cell, gy.cell] };
}

// Merge colours closer than `near` into one, most common first.
export function quantize(grid, near = 1800) {
  const counts = new Map();
  for (const row of grid) for (const c of row) if (c) { const k = c.join(","); counts.set(k, (counts.get(k) ?? 0) + 1); }
  const sorted = [...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ c: k.split(",").map(Number), n }));
  const centers = [];
  for (const { c, n } of sorted) {
    const hit = centers.find((k) => dist(k.c, c) < near);
    if (hit) { hit.members.push([c, n]); hit.n += n; } else centers.push({ c, n, members: [[c, n]] });
  }
  // Each centre becomes the weighted average of what joined it.
  for (const k of centers) {
    const w = k.members.reduce((s, [, n]) => s + n, 0);
    k.c = [0, 1, 2].map((i) => Math.round(k.members.reduce((s, [c, n]) => s + c[i] * n, 0) / w));
  }
  return centers;
}

const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");

export function toArt(img, options = {}) {
  const { grid, cell } = sample(img, options);
  const centers = quantize(grid, options.near);
  // Darkest colour is the outline, "o". The rest get letters by how common they are.
  const darkest = centers.reduce((a, b) => (a.c[0] + a.c[1] + a.c[2] <= b.c[0] + b.c[1] + b.c[2] ? a : b));
  const letters = "abcdefghijklmnpqrstuvwxyz".split("");
  const palette = {};
  for (const k of centers) { k.letter = k === darkest ? "o" : letters.shift(); palette[k.letter] = hex(k.c); }
  let rows = grid.map((row) => row.map((c) => c ? centers.reduce((a, b) => (dist(a.c, c) <= dist(b.c, c) ? a : b)).letter : ".").join(""));
  // Trim empty edges.
  while (rows.length && !/[^.]/.test(rows[0])) rows.shift();
  while (rows.length && !/[^.]/.test(rows.at(-1))) rows.pop();
  const left = Math.min(...rows.map((r) => r.search(/[^.]/)));
  const right = Math.max(...rows.map((r) => r.length - 1 - [...r].reverse().join("").search(/[^.]/)));
  rows = rows.map((r) => r.slice(left, right + 1));
  return { rows, palette, cell };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, ...rest] = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < rest.length; i += 2) opts[rest[i].replace(/^--/, "")] = Number(rest[i + 1]);
  const art = toArt(decodePng(readFileSync(file)), opts);
  console.error(`cell ${art.cell.map((c) => c.toFixed(2)).join(" x ")}, ${art.rows[0].length}x${art.rows.length}, ${Object.keys(art.palette).length} colours`);
  console.log(JSON.stringify(art, null, 1));
}
