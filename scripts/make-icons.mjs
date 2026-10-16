// Draws the mark (a round little bird mid-chat, beak open, in paper on
// sea-green; Jack's pick of six, 2026-10-16, for being readable at any size) as
// PNGs with no dependencies: a tiny PNG encoder over zlib, after Echo's.
// The green runs to the edges so phones round the corners themselves, and the
// bird stays inside the middle 80% circle, so the 512 doubles as the maskable
// icon. Run: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const PAPER = [243, 238, 229];
const GREEN = [45, 107, 95];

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

// Signed distances on a 32 grid: negative inside, positive outside.
function triangle(px, py, pts) {
  let d = Infinity,
    sign = 0;
  for (let i = 0; i < 3; i++) {
    const [ax, ay] = pts[i],
      [bx, by] = pts[(i + 1) % 3];
    const ex = bx - ax,
      ey = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(px - ax - t * ex, py - ay - t * ey));
    sign += Math.sign(ex * (py - ay) - ey * (px - ax));
  }
  return Math.abs(sign) === 3 ? -d : d;
}
const circle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;

// On the same 32 grid: the body, an open beak facing left, and an eye.
const body = (x, y) =>
  Math.min(
    circle(x, y, 17.6, 17.25, 8.5),
    triangle(x, y, [
      [9.75, 14.1],
      [4.75, 14.75],
      [9.4, 16.4],
    ]),
    triangle(x, y, [
      [9.4, 18.1],
      [5.25, 18.75],
      [10, 19.9],
    ]),
  );

function colourAt(x, y) {
  if (circle(x, y, 14.75, 14.75, 1.4) <= 0) return GREEN;
  return body(x, y) <= 0 ? PAPER : GREEN;
}

function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const s = 32 / size;
  const N = 4; // 4x4 samples per pixel for smooth edges
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < N; sy++)
        for (let sx = 0; sx < N; sx++) {
          const c = colourAt((x + (sx + 0.5) / N) * s, (y + (sy + 0.5) / N) * s);
          for (let k = 0; k < 3; k++) sum[k] += c[k];
        }
      const i = y * (size * 4 + 1) + 1 + x * 4;
      for (let k = 0; k < 3; k++) raw[i + k] = Math.round(sum[k] / (N * N));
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
