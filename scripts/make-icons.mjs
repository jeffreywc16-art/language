// Draws the app icon from the dragon itself (components/ui/Dragon.tsx), so
// the icon and the friend on screen are one drawing: the dragon, sitting, on
// a sky blue that runs to the edges so phones round the corners
// themselves. It stays inside the middle 80% circle, so the 512 doubles as the
// maskable icon. Renders through headless Chrome (CHROME, or its usual
// Windows place). Run: npx tsx scripts/make-icons.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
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

const dir = mkdtempSync(join(tmpdir(), 'icons-'));
for (const size of [192, 512]) {
  const dragon = renderToStaticMarkup(createElement(Dragon, { size: Math.round(size * 0.78) }));
  const page = join(dir, `${size}.html`);
  writeFileSync(
    page,
    `<html><body style="margin:0;width:${size}px;height:${size}px;background:${SKY};display:flex;align-items:center;justify-content:center">${dragon}</body></html>`,
  );
  execFileSync(CHROME, [
    '--headless=new',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${size},${size}`,
    `--screenshot=${resolve(`public/icon-${size}.png`)}`,
    pathToFileURL(page).href,
  ]);
  console.log(`public/icon-${size}.png`);
}
