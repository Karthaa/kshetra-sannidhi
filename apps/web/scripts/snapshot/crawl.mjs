// Visits every page of a running copy of the site, so that a recording server stores every read.
// Usage: node scripts/snapshot/crawl.mjs http://localhost:3000
const base = new URL(process.argv[2] ?? "http://localhost:3000");
const LIMIT = Number(process.env.CRAWL_LIMIT ?? 5000);
/** Addresses with a query are followed only on these lists, and never their page numbers. */
const QUERY_PAGES = /\/(temples|festivals|search|sources)$/;

const seen = new Set();
const queue = ["/en", "/ml"];
const failed = [];
let done = 0;

function wanted(href) {
  let u;
  try { u = new URL(href, base); } catch { return null; }
  if (u.origin !== base.origin) return null;
  if (/^\/(_next|api)\//.test(u.pathname) || /\.[a-z0-9]{2,5}$/i.test(u.pathname)) return null;
  if (/\/(desk)(\/|$)/.test(u.pathname)) return null;
  u.hash = "";
  if (u.search) {
    if (!QUERY_PAGES.test(u.pathname) || u.searchParams.has("page")) return u.pathname;
  }
  return u.pathname + u.search;
}

async function visit(p) {
  const res = await fetch(new URL(p, base), { redirect: "follow" });
  const html = await res.text();
  if (res.status >= 500) failed.push(`${res.status} ${p}`);
  for (const m of html.matchAll(/href="([^"]+)"/g)) {
    const next = wanted(m[1].replaceAll("&amp;", "&"));
    if (next && !seen.has(next) && seen.size < LIMIT) { seen.add(next); queue.push(next); }
  }
  done++;
  if (done % 100 === 0) console.log(`${done} pages visited, ${queue.length} waiting`);
}

for (const p of queue) seen.add(p);
const workers = Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const p = queue.shift();
    try { await visit(p); } catch (e) { failed.push(`error ${p}: ${e.message}`); }
  }
});
await Promise.all(workers);
console.log(`Visited ${done} pages. Problems: ${failed.length}`);
for (const f of failed.slice(0, 50)) console.log(f);
if (failed.length) process.exitCode = 1;
