// Saves the three tables the site's own search runs over, for the saved copy of the site.
// Reads only the public address and publishable key from .env.local and never prints them.
// Usage (from apps/web, while the database is on): node --env-file=.env.local scripts/snapshot/save-search-tables.mjs
import fs from "node:fs";
import path from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The database address and publishable key are not set.");
if (key.startsWith("sb_secret_") || key.includes("service_role")) throw new Error("Refusing a secret key.");

/** Every row of a query, a thousand at a time, since the database answers at most that many at once. */
async function all(query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/${query}`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Range: `${from}-${from + 999}`, "Range-Unit": "items" } });
    if (!res.ok) throw new Error(`${query.split("?")[0]} answered ${res.status}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

const cards = await all("site_cards?select=*&order=district_sort.asc,name_en.asc");
const names = await all("site_names?select=site_id,name&order=site_id.asc,name.asc");
const deities = (await all("site_deities?select=site_id,deities(slug)&order=site_id.asc"))
  .filter((r) => r.deities?.slug)
  .map((r) => ({ site_id: r.site_id, slug: r.deities.slug }));

fs.mkdirSync("snapshot", { recursive: true });
fs.writeFileSync(path.join("snapshot", "search.json"), JSON.stringify({ cards, names, deities }));
console.log(`Saved ${cards.length} records, ${names.length} names, ${deities.length} deity links.`);
