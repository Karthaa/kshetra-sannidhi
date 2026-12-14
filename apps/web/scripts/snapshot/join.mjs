// Joins the recorded reads (snapshot/entries/) and the search tables (snapshot/search.json)
// into src/data/snapshot.json, the saved copy the site reads with KS_SNAPSHOT=replay, and
// src/data/snapshot-meta.json, which says when it was saved.
// Usage (from apps/web): node scripts/snapshot/join.mjs "staging, 14 December 2026"
import fs from "node:fs";
import path from "node:path";

const dir = "snapshot";
const entries = {};
for (const f of fs.readdirSync(path.join(dir, "entries")).filter((f) => f.endsWith(".json"))) {
  const { key, ...rest } = JSON.parse(fs.readFileSync(path.join(dir, "entries", f), "utf8"));
  entries[key] = rest;
}
const search = JSON.parse(fs.readFileSync(path.join(dir, "search.json"), "utf8"));
const out = {
  meta: { saved_at: new Date().toISOString(), source: process.argv[2] ?? "database", entries: Object.keys(entries).length },
  entries: Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b))),
  search,
};
fs.writeFileSync(path.join("src", "data", "snapshot.json"), JSON.stringify(out));
fs.writeFileSync(path.join("src", "data", "snapshot-meta.json"), `${JSON.stringify(out.meta, null, 2)}\n`);
const size = fs.statSync(path.join("src", "data", "snapshot.json")).size;
console.log(`Saved copy: ${out.meta.entries} reads, ${search.cards.length} records, ${(size / 1e6).toFixed(1)} MB.`);
