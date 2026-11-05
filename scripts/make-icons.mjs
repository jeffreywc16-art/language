// Draws the app icons from the dragon itself (components/ui/Dragon.tsx), so
// the icon and the friend on screen are one drawing. Only its face: the whole
// dragon was a green speck at tab size (Jack, 2026-11-05). The face peeks up
// from the bottom edge, on a sky blue that runs to the edges so phones round
// the corners themselves, and its eyes and smile stay inside the middle 80%
// circle, so the 512 doubles as the maskable icon.
// Also writes favicon.ico, which browsers and Vercel's dashboard ask for first.
// Renders through headless Chrome (CHROME, or its usual Windows place).
// Run: npx tsx scripts/make-icons.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import DragonModule from '../components/ui/Dragon.tsx';

// tsx loads the component file as CommonJS, so its default arrives wrapped.
const Dragon = DragonModule.default ?? DragonModule;

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SKY = '#8fd9f9';
/** The face in the dragon's 240 square: horns to smile, cheek to cheek. */
const FACE = '58 46 124 124';

const dir = mkdtempSync(join(tmpdir(), 'icons-'));

function draw(size, out, fill) {
  const face = renderToStaticMarkup(
    createElement(Dragon, { size: Math.round(size * fill) }),
  ).replace('viewBox="0 0 240 240"', `viewBox="${FACE}"`);
  const page = join(dir, `${size}.html`);
  writeFileSync(
    page,
    `<html><body style="margin:0;width:${size}px;height:${size}px;background:${SKY};display:flex;align-items:flex-end;justify-content:center;overflow:hidden">${face}</body></html>`,
  );
  execFileSync(CHROME, [
    '--headless=new',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${size},${size}`,
    `--screenshot=${resolve(out)}`,
    pathToFileURL(page).href,
  ]);
  console.log(out);
}

draw(192, 'public/icon-192.png', 0.8);
draw(512, 'public/icon-512.png', 0.8);
draw(180, 'public/apple-icon.png', 0.8);
// At tab size the face fills the square.
const tab = join(dir, 'tab.png');
draw(48, tab, 1.05);

// An .ico holding one PNG: a 6-byte header, one 16-byte entry, the image.
const png = readFileSync(tab);
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2);
ico.writeUInt16LE(1, 4);
ico.writeUInt8(48, 6);
ico.writeUInt8(48, 7);
ico.writeUInt16LE(1, 10);
ico.writeUInt16LE(32, 12);
ico.writeUInt32LE(png.length, 14);
ico.writeUInt32LE(22, 18);
writeFileSync('public/favicon.ico', Buffer.concat([ico, png]));
console.log('public/favicon.ico');
