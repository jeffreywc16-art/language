// Draws the mark (two overlapping speech bubbles, sea-green in front talking
// from the left, warm amber behind answering from the right, on paper) as PNGs
// with no dependencies: a tiny PNG encoder over zlib, after Echo's.
// The mark stays inside the middle 80% circle, so the 512 doubles as the
// maskable icon. Run: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const PAPER = [243, 238, 229];
const GREEN = [45, 107, 95];
const AMBER = [181, 118, 42];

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
function roundRect(px, py, [x0, y0, x1, y1], r) {
  const qx = Math.abs(px - (x0 + x1) / 2) - (x1 - x0) / 2 + r;
  const qy = Math.abs(py - (y0 + y1) / 2) - (y1 - y0) / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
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
const bubble = (body, r, tail) => (x, y) =>
  Math.min(roundRect(x, y, body, r), triangle(x, y, tail));

const back = bubble([13, 7.5, 25.5, 18], 3.6, [
  [19.5, 17],
  [23.5, 17],
  [24.5, 21.5],
]);
const front = bubble([6.5, 12, 20, 23], 3.8, [
  [9, 22],
  [13.5, 22],
  [8.5, 25.5],
]);
const GAP = 1.3; // a ring of paper round the front bubble keeps the two apart at 48px

function colourAt(x, y) {
  const f = front(x, y);
  if (f <= 0) return GREEN;
  if (f <= GAP) return PAPER;
  return back(x, y) <= 0 ? AMBER : PAPER;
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
