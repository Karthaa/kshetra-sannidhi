# Kshetra Sannidhi handover

Updated: 28 November 2026. For whoever picks this work up next, human or AI.
Read `KSHETRA_SANNIDHI_SPRINT_STATUS.md` first for the current state, then this file for how to work.

## 1. The rules that do not bend

These come from the founder's briefs and apply to every change.

1. Never fabricate a temple record, a source, a date, a timing, a photograph or a test result.
2. Never touch production without the founder's explicit approval. That includes read-only looks.
3. Never ask the founder for a key, password or token, and never print one.
4. Never replace real data with mock data.
5. Nothing made with AI assistance is ever labelled Verified. Only a human reviewer sets that.
6. Never claim an affiliation with a government body, a temple board or a religious institution.
7. Explain a database change, its purpose and its consequence, before running it.
8. Report only checks that actually ran, with their real results.

## 2. What is where

| Thing | Location |
|---|---|
| Repository | GitHub `Karthaa/kshetra-sannidhi` (private). Work branch `claude/kerala-foundation`, draft pull request #1 |
| Web app | `apps/web` (Next.js App Router, React, TypeScript, Tailwind, Supabase JS, Leaflet) |
| Database migrations | `db/migrations/`: `0001_foundation.sql`, `0002_security.sql`, `0003_views_and_functions.sql`, `0004_reference_data.sql`, `0005_contributions.sql` |
| Research data, raw | `research/raw/group_A.json` to `group_H.json`, `source_registry.json`, `site_images.json` |
| Importer | `scripts/build_research_import.py` writes `db/seed/research_import.sql` and `research/export/` |
| Founder's document set | `docs/KSHETRA_SANNIDHI_*.md` |
| Design system | `docs/KSHETRA_SANNIDHI_DESIGN_SYSTEM.md` and `apps/web/src/app/globals.css` |
| Staging database | Supabase project `feolidpwxbxwpckuffuq` |
| Production database | Supabase project `pdwuaxzflhzpfdpavygz`. Untouched |
| Prototype | The founder's PC, `C:\claude\kshetra-sannidhi`, served at `http://localhost:3000` |

## 3. Running the app

```
cd apps/web
npm install
# .env.local needs three public values only:
#   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SITE_URL
npm run build
npm run start        # http://localhost:3000
```

The app uses the publishable key only. There is no service-role key anywhere in the project, and none is needed.

After importing new data into staging, delete `apps/web/.next/cache/fetch-cache` before `npm run build`. Otherwise the build reuses the data an earlier build fetched.

## 4. Checks

```
cd apps/web
npm run typecheck
npm run lint
npm run test:db      # security rules, as an anonymous visitor, against staging
npm run test:e2e     # browser tests: desktop and phone, both languages
```

- `test:db` must point at staging, never production. One test stores a marked row and runs only with `KS_TEST_WRITE=1`.
- `test:e2e` starts three extra copies of the site on ports 3101, 3102 and 3103 for the support page's three states (nothing configured, made-up UPI and bank values, made-up bank values only).
- `test:e2e` covers page rendering, the home page order, search, filters, the record page order, photograph credits, the four labels in both languages, the menu, accessibility (axe, WCAG 2.2 AA tags) and the nine design widths.
- The founder chose to run full test suites and long builds on their PC. Short runs and re-runs of failing tests can happen anywhere.
- Search matching lives in `apps/web/src/lib/search.ts`. A firm match is the word itself or its simplified spelling from the start; anything looser is used only when nothing matches firmly. Keep the search hint in the interface no stronger than what the tests prove.
- The data client (`apps/web/src/lib/supabase.ts`) retries reads only. If a new database function that only reads is added, list it in `READ_FUNCTIONS` there; anything not listed is treated as a write and is never repeated.

## 5. Changing staging data

There is no database connector and no database password in use. The working method:

1. Edit the research files or the importer.
2. Run `python3 scripts/build_research_import.py`. It rewrites `db/seed/research_import.sql` and a report in `research/export/import_report.md`. Read the whole report: it is where wrongly split lines, repeated gaps and a misspelt managing body were caught in November 2026.
3. Rehearse it: `bash db/dryrun/rehearse_import.sh` (as root, with a local PostgreSQL 16). Every line must say `ok`.
4. Build a trial copy: `python3 scripts/build_research_import.py --out <folder>` writes `research_import_preview.sql`, the same import followed by a deliberate error that carries the before and after counts, so it changes nothing.
5. Post the trial to the staging inbox: `python3 scripts/staging_inbox_post.py <label> <folder>/research_import_preview.sql`. This only stores text, and prints a command with a hash.
6. A project owner runs that printed `select public._deploy_apply('<label>', '<hash>');` in the Supabase SQL editor for the staging project. The call refuses any text whose hash differs. The trial must stop with `KSIMPORT` and the numbers the rehearsal gave.
7. Post and run `db/seed/research_import.sql` itself the same way, then read `app_settings.last_research_import` and count the tables.

The import is a merge. It adds and updates AI-imported research rows in place, never deletes a record or a source, and leaves alone anything a signed-in person has reviewed, edited, held or removed. A second run changes nothing. If the importer changes after a build but before the import is applied, restore `research/source_codes.json` from git and delete `research/import_state.json` before building again; once an import has been applied, leave both alone, because they record what staging holds.

Imported on 28 November 2026 (commit `bad834f`): all three research rounds. Staging went from 152 to 154 records (126 shown, 4 held, 24 leads), 442 to 848 statements, 206 to 360 sources, and gained 126 outside resources, all waiting for review.

For a small correction to rows that are already on staging, write a one-off patch in `db/seed/staging_patches/` that changes only the columns concerned, and post that file the same way. The importer must produce the same result, so a fresh import and a patched database agree. `20261128_festival_months.sql` is the example.

Festival months: the importer stores `site_festivals.ml_month` (1 = Chingam to 12 = Karkidakam) only when the source's timing wording names a Malayalam month. A timing that is only a research note that the source says nothing ("Not stated ...", "No date given ...") is stored as no timing. The app reads the stored month and never parses the text. Each festival's page address is its English name followed by the place's slug.

The inbox table and the apply function are temporary. Drop them before any production step:

```
drop function public._deploy_apply(text, text);
drop table public._deploy_inbox;
```

## 6. Photographs

- Candidates live in `research/raw/site_images.json`, one per record, each with the Commons file page, author, licence, a description and the basis on which it was matched to the place.
- The importer accepts a photograph only if it is a Wikimedia Commons file with an author and a licence on the allow-list (CC0, Public domain, CC BY, CC BY-SA).
- `IMAGE_HOLD` in the importer lists photographs held back, with the reason. `HERO_NEVER` lists photographs that may not open the home page.
- Imported photographs are `pending`. An editor has to approve each one before it can appear outside the research preview.
- Six visible records have no photograph. The reasons are in the `skipped` list of `site_images.json`. Do not fill the gap with a picture of another place.

## 6a. The support page

`/support` is a quiet "Buy me a coffee" page. The founder's rules: it is not a donation campaign, the creator is never the centre of the site, there are no pop-ups or banners, and nothing about it appears on the home page.

- Payment details are configuration, never code. They are read from the server's environment each time the page is asked for (`apps/web/src/lib/support-config.ts`). The keys are listed, blank, in `apps/web/.env.example`.
- To open support: add `SUPPORT_UPI_ID` (and, if wanted, `SUPPORT_UPI_NAME`) to `apps/web/.env.local` on the machine that serves the site, then restart the server. No rebuild is needed. With no valid UPI address the page says support is not open yet.
- Bank transfer details show only when `SUPPORT_BANK_ENABLED=true` and the bank fields are complete. The founder approved showing them on 28 November 2026. The values are typed by the founder into `.env.local` on the serving machine; an assistant does not type them, and they go nowhere else.
- With bank details configured and no UPI address, the page says "UPI is not set up yet" and points to the bank details.
- The creator's name is written "Sreehari S Kartha", as the founder wrote it on 28 November 2026. It is also the UPI payee name and the bank account holder unless `SUPPORT_UPI_NAME` or `SUPPORT_BANK_HOLDER` says otherwise.
- Never commit a real UPI address, account number or IFSC, and never put one in a document, a test or a screenshot. The tests use made-up values on two extra copies of the server (ports 3101 and 3102, see `playwright.config.ts`).
- The page only prepares a payment: a `upi://pay` link and the same link as a QR code. It cannot know whether a payment happened, and must never say that one did. Do not add a payment gateway or a verification step without the founder's separate approval.
- The creator's details live in `apps/web/src/lib/creator.ts`, and the portrait in `apps/web/public/creator/`. The creator note shows the portrait, the name, the role, LinkedIn and GitHub, and nothing else. The email address is the project's contact address and appears on the contact page only. The name stays in English until the founder supplies the Malayalam spelling.
- The page makes no tax claim: it says no tax receipt is issued and no tax benefit is offered.

## 6b. Contact, methodology and footer

- `/about/contact` shows one email address, read from `apps/web/src/lib/creator.ts`. It is the address the founder supplied for display. Do not add a telephone number, a postal address or another address unless the founder supplies it. Corrections always go to the contribution form.
- The methodology page (`/about/methodology`) states what the system does today, line by line. When behaviour changes (an editor is appointed, a review happens, a change page is built), change the matching line in `apps/web/src/i18n/ui.en.ts` and `ui.ml.ts` in the same commit. Never let it claim a review, a verification or an affiliation that has not happened.
- The footer has four link columns and a language link. Privacy, terms and editorial standards are sections of `/about/policies`.

## 6c. Search engines, sharing and headers

- Whether the site may be indexed is decided by one database setting, the one that marks a research preview (`app_settings.public_min_record_status`). In a preview every page carries `noindex`, `/robots.txt` closes the site and `/sitemap.xml` is empty. The rules are plain functions in `apps/web/src/lib/seo.ts`, tested for both states. Do not add a code or environment switch that could open indexing while records are unreviewed.
- Every page builds its title, description, canonical address, language alternates and link preview through `pageMeta()` in `apps/web/src/lib/meta.ts`. Use it for every new page.
- Link previews carry text only. Do not add a photograph to a preview until photographs are in our own storage with a credit that travels with the image.
- No structured data yet. Add it only for records a person has reviewed.
- Share controls are `ShareBar` and `ShareRow`. They load nothing from a third party.
- Icons: `apps/web/src/app/icon.svg` is the drawing; `node scripts/make-icons.mjs public/icons src/app` (run from `apps/web`) renders the PNG files. The drawings come from `brand/logo/svg`, written by `brand/source/brand.py`; the logo was chosen on 28 November 2026 (design system, section 11).
- Security headers and the content security policy are in `apps/web/next.config.ts`. A new third-party host (a new image source, an analytics service) will be blocked until it is added there, and one test checks that pages contact only this site, Wikimedia and OpenStreetMap. Add Strict-Transport-Security at the host once a domain is chosen.

## 7. How a record becomes trustworthy

`candidate` (a lead, never shown) → `in_research` → `source_supported` (shown in the preview, labelled as awaiting review) → `human_reviewed` → `published`.

Staging runs in preview mode (`app_settings.public_min_record_status = source_supported`). A production site should show `published` only.

Each statement carries its own status and evidence. The reader sees one of four labels; see the design system document for the mapping.

## 8. Known gaps and risks

1. No human has reviewed any record, translation, coordinate or photograph.
2. All Malayalam statement text is machine translated.
3. Photographs load straight from Wikimedia. Copy them to our own storage before launch.
4. The contribution limit is site-wide (30 an hour, 200 a day, 5 an hour per email address, in `app_settings.submission_limits`). There is no per-visitor limit; add one at the hosting edge.
5. The change log leaves out a sender's name and email but still copies the message text on edit or delete.
6. No backups on staging. No hosting. No monitoring.
7. Email sign-up is open on staging. New users get the lowest role and can change nothing, but it should be closed until the editor workspace exists.
8. `main` on GitHub is not protected, and there is no automated check on pull requests.
9. The name "Kshetra Sannidhi" has not been checked against company or trademark registers.

## 9. Next task

Phase 1B, in this order: dedicated search page (done, at `/search`), festival pages and month data (done), contribution reference numbers and rate limit (done), contact and methodology pages (done), search-engine and sharing foundations (done, kept switched off), a minimal editor sign-in and review queue. Details are in the sprint status file and the gap report.
