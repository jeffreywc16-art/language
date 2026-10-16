// Draws the mark (a dot with two ripples going out to the right: a voice and
// its echo, sea-green on paper) as PNGs with no dependencies: a tiny PNG
// encoder over zlib, after Luminate's.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [243, 238, 229];
const INK = [45, 107, 95];

function crc32(buf) {
  let c,
    crc = 0xffffffff;
  for (const b of buf) {
    c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const s = size / 32; // drawn on a 32 grid
  const cx = 12 * s,
    cy = 16 * s;
  const dotR = 3.6 * s,
    w = 1.7 * s,
    rings = [7.5 * s, 12.5 * s];
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let hit = 0;
      for (let sy = 0; sy < 4; sy++)
        for (let sx = 0; sx < 4; sx++) {
          const px = x + (sx + 0.5) / 4,
            py = y + (sy + 0.5) / 4;
          const d = Math.hypot(px - cx, py - cy);
          const ang = Math.abs(Math.atan2(py - cy, px - cx));
          if (d <= dotR) hit++;
          else if (ang < 0.95 && rings.some((r, i) => Math.abs(d - r) <= w / 2 + (i ? 0 : 0.2 * s))) hit++;
        }
      const a = hit / 16;
      const i = y * (size * 4 + 1) + 1 + x * 4;
      for (let k = 0; k < 3; k++) raw[i + k] = Math.round(BG[k] * (1 - a) + INK[k] * a);
      raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
for (const n of [192, 512]) writeFileSync(`public/icon-${n}.png`, png(n));
console.log('icons written');
