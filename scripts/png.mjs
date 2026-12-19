// Turns pixel art into PNG files. No dependencies.
import { crc32, deflateSync } from "node:zlib";

const rgba = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255);

// rows: equal-length strings, one letter per pixel. "." is clear unless background is set.
export function png(rows, palette, scale, background) {
  const w = rows[0].length * scale, h = rows.length * scale, line = w * 4 + 1;
  const clear = background ? rgba(background) : [0, 0, 0, 0];
  const raw = Buffer.alloc(line * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[Math.floor(y / scale)][Math.floor(x / scale)];
    raw.set(ch === "." ? clear : rgba(palette[ch]), y * line + 1 + x * 4);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}
