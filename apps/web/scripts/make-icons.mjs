// Renders the brand icons to PNG files for the web app manifest and the iOS home screen.
// Run from apps/web:  node scripts/make-icons.mjs public/icons src/app
// The drawings come from brand/logo/svg at the repository root, which brand/source/brand.py writes.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const brand = new URL("../../../brand/logo/svg/", import.meta.url);
const svg = (name) => readFileSync(new URL(`kshetra-sannidhi-${name}.svg`, brand), "utf8");
const out = process.argv[2], appDir = process.argv[3];
{
  const b = await chromium.launch();
  const jobs = [
    { file: `${out}/icon-192.png`, px: 192, art: "icon-forest" },
    { file: `${out}/icon-512.png`, px: 512, art: "icon-forest" },
    // Maskable: full-bleed colour, with the drawing inside the central safe zone a launcher may crop to.
    { file: `${out}/icon-maskable-512.png`, px: 512, art: "icon-maskable" },
    // iOS draws its own rounded corners and fills transparency with black, so this one is a full square.
    { file: `${appDir}/apple-icon.png`, px: 180, art: "icon-square" },
  ];
  for (const j of jobs) {
    const p = await b.newPage({ viewport: { width: j.px, height: j.px }, deviceScaleFactor: 1 });
    await p.setContent(`<html><body style="margin:0;background:transparent"><style>svg{display:block;width:${j.px}px;height:${j.px}px}</style>${svg(j.art)}</body></html>`);
    await p.screenshot({ path: j.file, omitBackground: true });
    await p.close();
  }
  await b.close();
}
