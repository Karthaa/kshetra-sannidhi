# Kshetra Sannidhi sprint status

Updated: 28 November 2026, Phase 1B in progress (search, support, festivals, contributions, and the contact, methodology and footer step done).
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

### Phase 1B so far

1. A dedicated search page at `/search`. It looks across temples and sacred places, festivals, deities and districts, groups what it finds by kind, and offers a tab for each kind. Every search box on the site now leads to it. The temple list keeps its own filter form.
2. Festivals are part of the search suggestions. A festival leads to its own page (see item 7).
3. Spelling variants are matched through a simplified spelling of each name (for example Etumanur, Chotanikara, Padmanabaswamy). Loose matches are used only when nothing matches firmly, so a word that merely sits inside a longer name is not offered. Transliteration between scripts is still not claimed.
4. The link to the other language keeps the reader on the same page from the first moment, then adds the filters.
5. The app now gives each staging read a time limit and tries a failed read up to three times. A write, such as a contribution, is never repeated. This follows one build on the founder's PC that timed out on a slow staging read and passed when run again.

6. A creator note and a "Buy me a coffee" support page, from the founder's brief of 28 November 2026:
   - `/support` in English and Malayalam: what support helps with, a choice of ₹51, ₹101, ₹251 or a custom amount, a UPI payment link for phones and a QR code for other devices, plain payment instructions, and a small creator note.
   - A small creator note on the About page (portrait, name, role, three links) and one link in the footer. Nothing on the home page, no pop-up, no banner.
   - No payment detail is in the code. The UPI address is read from the server's configuration. With none set, the page says support is not open yet and the amount choices are switched off.
   - Bank transfer details are built but hidden. They show only when the configuration switches them on. The founder's brief both forbids and permits publishing them, so they stay off until the founder confirms.
   - The page prepares a payment and stops. It never learns whether a payment was made and never says one was. It asks for no PIN, password or personal detail.
   - One new runtime dependency, `qrcode-generator` (MIT, no dependencies of its own), draws the QR code in the browser. One new test-only dependency, `jsqr` (Apache-2.0), reads the code back in the tests.

7. Festival pages, a district filter and stored Malayalam months:
   - Each festival recorded at a place has its own page at `/festivals/<festival name>-<place>`, in English and Malayalam. It shows only what the record holds: both names, the place and district, the temple's presiding deity (labelled as the temple's, not the festival's), the timing in the source's own words, the Malayalam month when the source names one, the source with its reliability, and the day the entry was added. It then lists other festivals at the same place, the same name at other places, and other festivals in the same month.
   - No date is worked out anywhere. The page says the record holds no date confirmed with the temple, and that a date inside the source's wording is the source's own for the year it names. It also says plainly that rituals, background and regional differences are not yet recorded.
   - The festivals page can be narrowed to one district. Only districts with a recorded festival are offered, each with its count.
   - Months are now data. The importer stores a month number only when the source's timing wording names a Malayalam month, and never from an English month, a star or the festival's name. Where the wording names two months, the first is stored. The site no longer reads months out of the text itself.
   - Festival names on the home page, district pages, temple pages and search now open the festival's page.
   - Not built, because the record does not hold the data: ritual and Ekadashi filters, cultural background, regional variations, and confirmed dates for a year.

8. Contributions:
   - Every submission now gets a reference number such as KS-85499-D0E32, shown to the sender with a copy button once the submission is stored. The number identifies the submission and gives no access to it. The confirmation is brought into view, because the form is long.
   - Nine guided paths, covering the seven the master prompt lists: a place we have not recorded, a correction, something out of date, historical information, a ritual or tradition, a story or legend, a source, a photograph, and anything else about a recorded place. Each path has its own instruction. A photograph still needs a statement of rights, now stored as its own field.
   - The confirmation says what to expect: an editor reads every submission, no time is promised, a reply comes only if an email address was left, and nothing is published automatically.
   - A limit on how fast the queue can fill, held in the database so it cannot be bypassed: 30 an hour and 200 a day across the site, and 5 an hour from one email address. When it is reached the form says so and stores nothing.
   - The change log no longer copies a sender's name or email.
   - Not built: photograph upload (the form still asks where the photograph can be seen), contributor accounts, and a per-visitor limit.

9. Contact, methodology and footer (no database change):
   - A contact page at `/about/contact`, listed in the About menu. Corrections are sent to the contribution form. Everything else (general enquiries, technical problems, feedback, collaboration, volunteering, research) goes to one email address, shown as text with a copy button. It is the address the founder supplied for public display on the creator note; the founder has not yet said it is also the right address for general enquiries. No telephone number, postal address or other contact detail is shown, and none was invented. The page says there is no support desk, no promised reply time and no institutional affiliation.
   - The methodology page gained six sections: when sources disagree, what is published and when, how a contribution is handled, community guidelines, update history, and the limits of this record. Each line states what the system does today. Where something is missing the page says so: no editor has been appointed, no human has reviewed a record, the Malayalam statement text is machine translated, positions are approximate, and there is no public page of changes yet.
   - The line "every statement shown carries evidence from a source that can be named in public" was checked on staging as an anonymous visitor before it was written: 428 visible statements, none without a public source. A database test already fails if that stops being true. It is a tested condition, not a hard rule in the database.
   - The footer gained a fourth column, "Help and policies": contact, send a correction (which opens the form on the correction path), editorial standards, privacy and terms. It also offers the same page in the other language. The policies page now points to the contact page.

Database change for contributions (staging only), `db/migrations/0005_contributions.sql`, applied on 28 November 2026 through the staging inbox after a dry run on a local copy of the tables:

- Adds three columns to `submissions` (`topic`, `rights_confirmed`, `reference`), three checks, one unique index, one setting (`submission_limits`), one trigger (`guard_submission`) and two functions (`submit_contribution`, `new_submission_reference`). Replaces the `audit_row` function with one that leaves a sender's name and email out.
- Changes no temple record and publishes nothing. Sites (152) and statements (442) were counted after the change.
- To undo: drop the trigger, the two functions, the setting and the three columns, and restore `audit_row` from `0002_security.sql`.

Database change for festivals in Phase 1B (staging only, data only, no structure change). Applied on 28 November 2026 through the staging inbox, from `db/seed/staging_patches/20261128_festival_months.sql`:

- Purpose: store the Malayalam month on festival rows whose source names it, and stop storing "the source does not say" research notes as if they were timing.
- Effect: of the 85 festival rows, 36 now hold a month (0 before) and 11 now hold no timing (their text was only a note such as "Not stated in the source"). The other 74 timing texts are unchanged, checked by comparing a hash of them before and after. No row was added or removed.
- To undo: clear the month column; the notes are kept in the raw research files and listed in `research/export/import_report.md`.
- A first posting of this patch carried only the month change and was applied; a second inbox row with the same text was posted by mistake and never applied. It is harmless and goes when the inbox is dropped.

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

Phase 1B checks so far (cloud workspace, same day). The whole browser suite has not been run again since Phase 1A; these are the parts that the changes touch.

| Check | Result |
|---|---|
| Type check and lint after each change | Passed |
| Flow tests (46 tests, each run twice: 92 runs) | First run of the new tests: 5 failed. 4 were a test locator that matched two status lines, and 1 was a timing-dependent failure in the language link test on the phone project. After fixing both: 88 passed, 0 failed, 4 skipped by design |
| Search page rendering and accessibility (18 tests, desktop and phone, both languages) | 18 passed |
| Nine design widths, now including the search page (desktop project) | 2 passed, 2 skipped by design on the phone project |
| Page rendering on desktop after the data-read change (42 tests) | 42 passed |
| Retry behaviour of the data client, with a stand-in network (8 cases) | As designed: reads retried up to three times, writes never retried |
| Support page tests, first run (24 tests: desktop and phone, no payment details and made-up test details, both languages) | 22 passed, 2 failed. Both failures were one test locator that also matched a hidden page announcer |
| Support page tests after fixing the locator and adding a check that reads the QR code back (24 tests) | 24 passed. The QR code holds exactly the same payment link as the button |
| All other browser tests after the footer and About changes (218 tests) | 214 passed, 0 failed, 4 skipped by design. Together with the 24 above that is the whole browser suite: 242 tests, 238 passed, 0 failed, 4 skipped |

| Festival tests, first run (16 tests: desktop and phone) | 12 passed, 4 failed. All 4 were the tests' own selectors: one matched the filter form as well as its menu, and one counted the list before it had arrived |
| Festival tests and all flow tests after fixing the selectors (62 tests) | 60 passed, 0 failed, 2 skipped by design |
| Page rendering and accessibility for the festival routes (24 tests, desktop and phone, both languages) | 24 passed |
| Nine design widths, now including a festival page (desktop project) | 2 passed, 2 skipped by design on the phone project |

| Contribution migration on a local copy of the tables (PostgreSQL 16) | Applied twice without error. An older test row received a reference. The public role could call the function, could not read submissions, could not choose a reference and could not arrive pre-approved. The sixth submission from one address and the first beyond the site-wide limit were refused. Old and new log rows held no name or email |
| Database security rules after the migration (19 tests against staging) | 18 passed, 0 failed, 1 skipped by design. Run once more with the write test switched on: 19 passed, storing one marked test row |
| Flow and festival tests after the contribution change (66 tests) | 62 passed, 0 failed, 4 skipped by design (two are device-specific, two are the write test, which stores a row only when asked) |
| The form's write test, run on its own on desktop | Passed twice (once before and once after the confirmation was changed to come into view). Each run stored one marked test row |
| Contribute and festival pages: rendering, accessibility and nine widths (36 tests) | 34 passed, 0 failed, 2 skipped by design |

| Contact, methodology and footer tests, first run (16 tests: desktop and phone) | 14 passed, 2 failed. Both were one test selector that looked for a link by the wrong name |
| The same tests after fixing the selector (16 tests) | 16 passed |
| Accessibility on every listed page in both languages, and the nine design widths, after the footer changed on every page (96 tests) | 94 passed, 0 failed, 2 skipped by design on the phone project |
| Menu, footer and About-page tests, with rendering and accessibility for the About routes (58 tests) | 56 passed, 0 failed, 2 skipped by design |

The whole browser suite has not been run in the cloud since the festival, contribution and contact changes; that run is for the founder's PC.

Not tested: a person using a screen reader or keyboard only; real phones; slow networks; load; the contribution form storing a real row (the write test is skipped by default).

## 6. Security and editorial notes

- The public key can read only what the security rules allow. Anonymous visitors cannot add, approve or remove a photograph, change a record, or mark anything Verified (all tested).
- Photographs are loaded directly from Wikimedia. Wikimedia limits heavy use, and the reader's browser contacts Wikimedia. Before launch the photographs should be copied to our own storage with their credits. A failed photograph now shows a quiet mark, not a broken picture.
- Map tiles come from OpenStreetMap, a third party. The map never asks for the reader's location on its own.
- Contributions are limited in the database to 30 an hour and 200 a day across the site, and 5 an hour from one email address. There is no per-visitor limit yet, so one sender could close the form to everyone for up to an hour. That limit belongs at the hosting edge once hosting is chosen.
- The change log no longer copies a sender's name or email. It still copies the message text when a submission is edited or deleted.
- Staging holds five submissions that begin "[automated test]" (counted in the database). They were stored by the write tests and the screenshots on 28 November 2026 and can be deleted by an administrator.
- No backups are configured on staging.
- "Kshetra Sannidhi" is a working name. No registry or trademark search has been done.

## 7. What remains

### Phase 1B: finish the public foundation
1. Done: a dedicated search page across temples, deities, festivals and districts.
2. Done: festival pages, a district filter, and Malayalam months stored as data (36 of 85 festival rows name a month in their source). Still open: ritual and Ekadashi filters and confirmed yearly dates, which need data the record does not hold.
3. Done: reference numbers, the guided paths, a database limit on the queue, and the change-log privacy fix. Still open: a per-visitor limit at the hosting edge, and photograph upload.
4. Done: a contact page, six methodology sections and the footer per the master prompt. Still open: the founder's confirmation of the contact address, a Malayalam editor's review of the new text, and a public page of changes over time.
5. Search-engine foundations (kept switched off), brand assets, web app manifest, WhatsApp sharing, security headers.
6. A minimal editor sign-in and review queue, so a human can start approving records and photographs.
7. Accessibility and performance passes with a person, not only tools.
8. Copy photographs to our own storage.

### Later phases
Deeper knowledge (deity profiles, stories, trails, learning pages), optional accounts, preservation and open data. See the gap report.

## 8. Decisions waiting for the founder

1. Who the first human reviewer is, and who reviews Malayalam.
2. The brand mark.
3. Whether the creator's email address is the right public address for general enquiries, collaboration and research. The contact page uses it for now, because it is the only address the founder supplied for display.
4. Whether to close open sign-up on staging now.
5. Where to host a shareable preview.
6. Analytics: none, or a privacy-respecting one.
7. Backups and the Supabase plan.

8. Support page: the UPI address to receive support (none was supplied, so the page shows "not open yet").
9. Support page: whether the bank account details may be shown publicly. The brief says both no and yes.
10. Support page: how the creator's name should be written in Malayalam (it is shown in English for now), and whether the line "no tax receipt is issued" is right.

Decided on 28 November 2026: four evidence labels plus a "Tradition or belief" marker; long test runs and builds go to the founder's PC.

## 9. Results on the founder's PC

Run on 28 November 2026 on KarthaPC, on the Phase 1A code (commit `f15811a`), after the founder approved setting aside one npm-made change to `apps/web/package-lock.json`. That change is kept in a git stash named "npm lockfile rename before Phase 1A".

| Step | Result |
|---|---|
| Update and push | Fast-forwarded to `f15811a` and pushed to GitHub (`claude/kerala-foundation`) |
| `npm ci` | 380 packages, 0 vulnerabilities reported. It needed the old prototype server stopped first, because that server held a file open |
| Build | The first build timed out while pre-rendering the Malayalam home page, in a staging read. The second, with nothing changed, passed in 25 seconds. The retry described in section 3 is the response |
| Prototype | Running at `http://localhost:3000` |
| Type check | Passed |
| Lint | Passed |
| Database security rules | 16 passed, 0 failed, 1 skipped by design |
| Browser tests | Not run. The test browser was not installed on the PC. The founder approved installing it later the same day |

Later the same day, after the founder approved installing the test browser on the PC:

| Step | Result |
|---|---|
| Test browser | Playwright's Chromium installed (about 116 MB downloaded) |
| Browser tests on the Phase 1A code (`f15811a`) | 182 tests: 178 passed, 0 failed, 4 skipped by design, in 1.8 minutes |
| Update to the search page code (`6fdd6db`) | Bundle hash checked, fast-forwarded, pushed to GitHub |
| Build | Passed first time, 243 pages |
| Type check and lint | Passed |
| Database security rules | 16 passed, 0 failed, 1 skipped by design |
| Browser tests on `6fdd6db` | 210 tests: 206 passed, 0 failed, 4 skipped by design, in 1.9 minutes |

The support page has not yet been run on the PC.
