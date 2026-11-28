# Kshetra Sannidhi: second research round on the 97 leads, brief for the researcher

Written on 28 November 2026 by the build thread. It follows the founder's approval of the same day for step 4 of the next phase:

> "Begin researching the 97 existing leads. Prioritise source quality, geographical coverage and useful information rather than achieving an arbitrary record count. Keep unsupported leads hidden."

Kshetra Sannidhi is a bilingual (Malayalam and English), source-backed knowledge platform about the temples and sacred places of Kerala's 14 districts. Trust is the product. The first round produced 54 records that readers can see on staging and 97 leads: places that an accountable source listed and nobody has researched. A lead is a name on a list. It is hidden from the public and stays hidden until research supports it.

## What to do

Turn leads into researched records where accountable sources allow, and say plainly where they do not.

1. Read `/mnt/project-files/kshetra-sannidhi/research/inputs/ROUND1_BRIEF.md` in full. Its rules, statuses, wording and output format all apply to this round without change. Then read `ROUND1_FETCH_NOTES.md` in the same folder: it lists hosts that could not be reached and list pages that worked.
2. The leads are in `/mnt/project-files/kshetra-sannidhi/research/inputs/leads.csv`: slug, name, district, locality, type, the source that listed it, and a note. Several notes already say why the first round stopped (one source only, a contradiction, a page that could not be opened). Start from that note.
3. `sites_index.csv` lists the 54 records that already exist. Do not research those again here. If a lead turns out to be the same place as an existing record, say so in `research_notes` and do not create a second record.
4. `source_registry.csv` lists the 206 sources already registered. You may cite them, but open the page again yourself before you rely on it.

## Priorities

- **Source quality first.** A lead becomes a record only when at least one accountable source that you opened supports at least one publishable statement about it. Otherwise leave it as a lead and record what you tried.
- **Geographical coverage.** Malappuram, Kozhikode and Wayanad have the fewest leads and the fewest records. Work so that every district gains something before any district gains a lot. A good order is one or two leads from each district in turn.
- **Useful information.** Prefer leads where sources can say something a reader would value: what the place is, its deity, its festival, its history or its heritage status. A record with a name and a location and nothing else is not worth creating.
- **Variety.** Kavus, cave temples, Muthappan shrines and other non-mainstream sacred places matter as much as large temples, where an accountable public source documents them.
- **No target number.** If twenty leads can be properly evidenced, deliver twenty.

## Rules that cannot be bent

All of the first round's rules, and in particular:

- Nothing from memory. Every fact comes from a page you opened in this session.
- Never fabricate a source, an address, a quotation, a date, a deity, a festival, a coordinate or a Malayalam spelling.
- Wikipedia, Wikidata, OpenStreetMap, travel blogs and listing sites are leads only.
- Legends are `traditional_account`, worded "According to tradition ...". Disagreement between sources is recorded as `disputed`, not resolved.
- Never use the status `verified`. No human has reviewed anything.
- **Private and family shrines stay protected.** If sources describe a place as privately owned, a family shrine, or the subject of an ownership or entry dispute, do not create a public record. Set `site_type` to `family_temple` where that is what it is, explain in `research_notes`, and leave the decision to a person.
- **Sacred groves and sensitive locations.** Do not record coordinates for a kavu or a private shrine unless an official source publishes them.
- You may write only inside `/mnt/project-files/kshetra-sannidhi/research/leads-round/out/`. Change nothing else. You have no access to the database or the website code, and you do not need any.

`/mnt/project-files` is a network folder: put a trailing slash on folder paths, never search the whole folder, and re-read a file about ten seconds after you write it.

## Output

Write files in exactly the shape given in `ROUND1_BRIEF.md`, one file per batch of districts, named `/mnt/project-files/kshetra-sannidhi/research/leads-round/out/group_<letter>.json`, with letters from `J` onwards (`A` to `H` are taken by the first round). Use the letter as the prefix of your source references (`J-S1`, `J-S2`).

Two additions to that shape:

- In each site, add `"lead_slug": "<the slug from leads.csv>"` so the record replaces its lead instead of duplicating it.
- Add a top-level list `"leads_not_promoted": [{"lead_slug": "...", "tried": "What you searched and opened", "why": "Why it stays a lead"}]`. Every lead you looked at appears either as a site or in this list.

Save after every site. Before you finish a file, check it with `python3 -c "import json;json.load(open(PATH))"`.

## The closing note

When you stop, write `/mnt/project-files/kshetra-sannidhi/research/leads-round/out/SUMMARY.md` with, counted from your files and not estimated: leads examined; leads that became records, by district; leads that stay leads, with the commonest reasons; new sources opened; anything that looked like a private shrine or a dispute; hosts that refused to be fetched.

## How the results are used

The build thread runs each file through the same mechanical checks as the first round (a claim cannot arrive as verified, evidence from a source nobody opened is dropped, a statement needs the accountable sources its status claims) and imports it into the staging database. Everything arrives marked AI-assisted and unreviewed. Nothing you write is published as it stands, and leads that are not promoted stay hidden.
