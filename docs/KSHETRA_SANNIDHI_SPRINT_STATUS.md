# Kshetra Sannidhi sprint status

Updated: 28 November 2026, end of Phase 1A.
This is a research preview on staging. It is a prototype, not a production-ready system, and nothing in it has been reviewed by a human editor.

Related: the full inspection and gap report (49 areas compared with the founder's master prompt) is the Claude Doc "Kshetra Sannidhi inspection and gap report". This file is the short running status.

## 1. Where things stand

| Area | State |
|---|---|
| Production (Supabase `pdwuaxzflhzpfdpavygz`) | Never queried or changed. Needs the founder's explicit approval for anything. |
| Staging (Supabase `feolidpwxbxwpckuffuq`) | Schema, security rules and research content in place. All work happens here. |
| Code | Branch `claude/kerala-foundation`, draft pull request #1 against `main`. Not merged. |
| Hosting | None. The prototype runs on the founder's PC at `http://localhost:3000`. |
| Search engines | Blocked (`noindex, nofollow`) while the site is a research preview. |

## 2. What staging holds

| Item | Count | Note |
|---|---|---|
| Sacred sites | 152 | 54 source-supported and visible in the preview, 1 held in research, 97 leads that are not shown |
| Statements (claims) | 442 | Each tied to its evidence. 0 are Verified, because no human has reviewed any |
| Sources | 206 | 178 opened and cited, 28 unopened leads kept private |
| Photographs | 47 | Wikimedia Commons, each with author, licence, file page and a description. All await an editor's approval |
| Photographs held back | 1 | Sabarimala: shows the sanctum with pilgrims. Held until an editor decides |
| Visible records without a suitable photograph | 6 | No file, identity not provable, or only unsuitable pictures. They show a placeholder |
| Malayalam statement text | 428 | Machine translated, unreviewed, and marked so on every page |
| Coordinates | 34 sites | All approximate and unreviewed |
| Users | 0 | Email sign-up is still open on staging (founder decision pending) |

## 3. Phase 1A: what changed

Goal: bring the existing prototype into line with the founder's master prompt of 28 November 2026.

1. Colours set to the locked "Grove and lamp" values, with one rule that keeps brass and muted text readable on sand and moss surfaces.
2. Content width set to 1200 px.
3. Evidence labels reduced to the locked four (Verified, Source documented, Community submitted, Sources differ), with a separate "Tradition or belief" marker, as the founder chose.
4. Home page rebuilt in the locked eight-section order, with a licensed photograph beside the search and no map.
5. Search results changed to compact rows; filters open on request and stay open while one is in use.
6. Temple record rebuilt in the locked order: photograph, both names, facts, evidence summary, sticky contents, introduction, history, architecture, deities, festivals and rituals, traditions, visitor information, location, nearby, sources, last updated, related, share and correction.
7. Visitor information says plainly when nothing is held from a confirmed source. No timing, dress code or fee is invented.
8. 47 licensed photographs imported, each credited wherever it is shown.
9. Narrow-phone defects fixed: no page scrolls sideways at 320, 360, 375, 390, 430, 768, 1024, 1280 or 1440 px, in either language.
10. The search hint now claims only what is tested (small spelling differences), not transliteration.

## 4. Database changes in Phase 1A (staging only)

No table, column, view, function or security rule was changed.

| Change | Kind | Purpose | Consequence |
|---|---|---|---|
| 47 rows in `media_assets` | Data | The licensed photographs | Shown in the preview only, because their review state is `pending`. They would not appear on a published site until an editor approves each one |
| 1 row in `app_settings`, key `home_hero_sites` | Data | The list of records whose photograph may open the home page | Public and readable by anyone, like the other public settings. An admin can change it |
| Research content re-imported | Data | The importer replaces all AI-imported research rows each time it runs | Same 152 sites, 442 statements and 206 sources as before |

Still on staging and due to be dropped before any production step: the temporary table `public._deploy_inbox` and function `public._deploy_apply(text, text)`, which let reviewed SQL be applied without a database password. The public cannot call the function (tested).

## 5. Checks run on 28 November 2026

Only what actually ran is listed.

| Check | Result |
|---|---|
| Type check (`npm run typecheck`) | Passed |
| Lint (`npm run lint`) | Passed |
| Database security rules (`npm run test:db`, 17 tests, as an anonymous visitor against staging) | 16 passed, 0 failed, 1 skipped. The skipped test stores a marked test row and runs only when asked |
| Browser tests, first full run (182 tests: desktop and phone, both languages) | 138 passed, 40 failed, 4 skipped. All 40 failures were real: text contrast on a photo chip and a selected card, link names that did not match their visible text, and filter labels |
| After fixing those, the whole browser suite again on the final build (182 tests) | 178 passed, 0 failed, 4 skipped. The 4 skipped are written for one screen size only: the phone menu test on desktop, and the desktop navigation test and the two width tests on phone |
| Type check, lint and database rules again on the final state | Passed, passed, and 16 passed with 1 skipped |
| Manual screenshots | Home, temple list, record, festivals, heritage on desktop and phone, English and Malayalam |

Not tested: a person using a screen reader or keyboard only; real phones; slow networks; load; the contribution form storing a real row (the write test is skipped by default).

## 6. Security and editorial notes

- The public key can read only what the security rules allow. Anonymous visitors cannot add, approve or remove a photograph, change a record, or mark anything Verified (all tested).
- Photographs are loaded directly from Wikimedia. Wikimedia limits heavy use, and the reader's browser contacts Wikimedia. Before launch the photographs should be copied to our own storage with their credits. A failed photograph now shows a quiet mark, not a broken picture.
- Map tiles come from OpenStreetMap, a third party. The map never asks for the reader's location on its own.
- The contribution form has no rate limit yet.
- The change log copies a submitter's name and email when a submission is edited or deleted. This needs a privacy fix before real submissions are invited.
- No backups are configured on staging.
- "Kshetra Sannidhi" is a working name. No registry or trademark search has been done.

## 7. What remains

### Phase 1B: finish the public foundation
1. A dedicated search page across temples, deities, festivals and districts.
2. Festival pages, a district filter, and Malayalam months stored as data (0 of 84 festival rows have a month set).
3. Reference numbers, more paths and a rate limit for contributions; the change-log privacy fix.
4. Methodology additions, a contact page (needs the founder's details), footer per the master prompt.
5. Search-engine foundations (kept switched off), brand assets, web app manifest, WhatsApp sharing, security headers.
6. A minimal editor sign-in and review queue, so a human can start approving records and photographs.
7. Accessibility and performance passes with a person, not only tools.
8. Copy photographs to our own storage.

### Later phases
Deeper knowledge (deity profiles, stories, trails, learning pages), optional accounts, preservation and open data. See the gap report.

## 8. Decisions waiting for the founder

1. Who the first human reviewer is, and who reviews Malayalam.
2. The brand mark.
3. Contact details and a founder introduction for the About pages.
4. Whether to close open sign-up on staging now.
5. Where to host a shareable preview.
6. Analytics: none, or a privacy-respecting one.
7. Backups and the Supabase plan.

Decided on 28 November 2026: four evidence labels plus a "Tradition or belief" marker; long test runs and builds go to the founder's PC.

## 9. Full-suite result on the founder's PC

Not run yet. The founder chose to run long test runs on their PC. On the first attempt the PC found one local change made by npm (two lines in `apps/web/package-lock.json`) and asked for the founder's own approval before setting it aside. The results in section 5 therefore come from the cloud workspace, run against the final build and the staging database. When the PC run happens, its numbers belong here.
