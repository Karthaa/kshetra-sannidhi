// Export SVG files to PNG. Each job: "<svg>::<png>::<width px>[::<ground colour>]". No ground means transparent.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
(async () => {
  const jobs = fs.readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean);
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const job of jobs) {
    const [src, out, widthArg, ground] = job.split("::");
    const svg = fs.readFileSync(src, "utf8");
    const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const w = Number(widthArg);
    const h = Math.round((w * Number(m[2])) / Number(m[1]));
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<style>html,body{margin:0;background:${ground || "transparent"}}svg{display:block;width:${w}px;height:${h}px}</style>${svg}`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await page.screenshot({ path: out, omitBackground: !ground, clip: { x: 0, y: 0, width: w, height: h } });
  }
  await browser.close();
  console.log("exported", jobs.length);
})();
