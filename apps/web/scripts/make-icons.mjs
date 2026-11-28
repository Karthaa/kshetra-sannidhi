// Renders the working mark to PNG files for the web app manifest and the iOS home screen.
// Run from apps/web:  node scripts/make-icons.mjs public/icons src/app
// The drawing is the same as src/app/icon.svg and the mark in the site header.
import { chromium } from "playwright";
const glyph = `<g fill="none" stroke="#f1e7cc" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
<path d="M24 4.5v4.5"/><path d="M11 20 24 9l13 11z"/><path d="M5 32l8.5-11h21L43 32z"/><path d="M12 32.5V43h24V32.5"/><path d="M20.5 43v-5.5a3.5 3.5 0 0 1 7 0V43"/></g>`;
// The glyph is drawn in a 48-unit box. `scale` sets how much of the 64-unit canvas it fills.
const svg = (rx, scale) => {
  const size = 48 * scale, off = (64 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%"><rect width="64" height="64" rx="${rx}" fill="#1f3d2f"/><g transform="translate(${off} ${off + 0.5 * scale}) scale(${scale})">${glyph}</g></svg>`;
};
const out = process.argv[2], appDir = process.argv[3];
{
  const b = await chromium.launch();
  const jobs = [
    { file: `${out}/icon-192.png`, px: 192, rx: 14, scale: 1 },
    { file: `${out}/icon-512.png`, px: 512, rx: 14, scale: 1 },
    // Maskable: full-bleed colour, with the drawing inside the central safe zone a launcher may crop to.
    { file: `${out}/icon-maskable-512.png`, px: 512, rx: 0, scale: 0.74 },
    // iOS draws its own rounded corners and fills transparency with black, so this one is a full square.
    { file: `${appDir}/apple-icon.png`, px: 180, rx: 0, scale: 0.86 },
  ];
  for (const j of jobs) {
    const p = await b.newPage({ viewport: { width: j.px, height: j.px }, deviceScaleFactor: 1 });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg(j.rx, j.scale)}</body></html>`);
    await p.screenshot({ path: j.file, omitBackground: true });
    await p.close();
  }
  await b.close();
}
