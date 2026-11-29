# Kshetra Sannidhi sprint status

Updated: 28 November 2026, Phase 1B in progress (search, support, festivals, contributions, contact and methodology, and the search-engine and sharing foundations done; the founder's decisions of 28 November applied).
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

As counted on staging on 28 November 2026, after the research import of that evening (three research rounds, see section 10).

| Item | Count | Note |
|---|---|---|
| Sacred sites | 154 | 126 source-supported and visible in the preview, 4 held in research for a person's decision, 24 leads that are not shown |
| Visible records by kind | 126 | 110 temples, 8 kavus, 5 cave temples, 2 shrines, 1 temple complex. Every one of the 14 districts has at least 5 |
| Statements (claims) | 848 | Each tied to its evidence. 11 are hidden as unverified. 0 are Verified, because no human has reviewed any |
| Sources | 360 | 334 opened and cited, 26 unopened leads kept private |
| Outside resources | 126 | 52 videos, 57 photographs, 12 articles, 3 official pages, 2 archive items, joined to records by 127 links. All wait for an editor and none is shown. 9 arrived restricted, each with the researcher's reason |
| Photographs | 47 | Wikimedia Commons, each with author, licence, file page and a description. All await an editor's approval |
| Photographs held back | 1 | Sabarimala: shows the sanctum with pilgrims. Held until an editor decides |
| Visible records without a photograph | 79 | The 72 records made from leads have none yet, and 7 first-round records have no suitable one. They show a placeholder |
| Malayalam statement text | 848 | Machine translated, unreviewed, and marked so on every page |
| Malayalam names seen in a source | 8 records | The other names in Malayalam script are not yet recorded |
| Coordinates | 79 sites | All approximate and unreviewed |
| Festival entries | 152 | 78 carry a Malayalam month read from the source's own wording |
| Users | 1 | The founder's owner account, made by the founder. It had not been signed in to by 17:00 UTC. Sign-up was closed at 15:55 UTC and is open again, with phone sign-in on, after the founder's own changes to the page (decision pending) |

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

10. Search-engine and sharing foundations, kept switched off (no database change):
   - Every page now declares its own canonical address, its counterpart in the other language and a default language. A filtered or searched list names the plain list as canonical.
   - Link previews (WhatsApp and other apps that read Open Graph) carry the page's own title, description and language. They carry text only. A photograph is left out on purpose: its licence asks for a credit and a link preview cannot show one.
   - `/robots.txt` and `/sitemap.xml` exist. While the site is a research preview, robots.txt asks every crawler to stay out and the sitemap is empty; every page also keeps its `noindex` mark. The switch is the database setting that marks the preview, not a setting in code. Outside the preview the sitemap lists each public page once per language. Search results and the support page are never listed.
   - Not built: structured data. The master prompt allows it only where the information is factual and sufficiently supported, and no record has been reviewed by a person yet.
   - Sharing: records, festivals, deities and districts each carry "Copy link" and a WhatsApp link that works in a browser with no app installed, plus the device's own share sheet where there is one. The link shared is the page's own address in the language being read. Nothing is loaded from WhatsApp or anyone else.
   - A web app manifest and icons at 192 and 512 pixels, so a phone can add the site to its home screen. The icons were first the working mark from the site header. On 28 November the founder chose the "Sannidhi" logo, and the header, footer, browser tab icon and these icons now carry it (see section 11 of the design system). Nothing is cached for offline use yet.
   - Security headers on every page: no content sniffing, no framing by other sites, a referrer policy, a permissions policy (position only on request, for the map), and a content security policy that lets the browser load only this site, photographs from Wikimedia and map tiles from OpenStreetMap. The policy still allows inline scripts, which the framework writes into each page; a stricter per-request policy is a later step. Strict-Transport-Security is left to the host, because it binds a domain and no domain has been chosen.

11. The founder's decisions of 28 November 2026 (5:52 PM IST), applied:
   - The contribution limits stand (30 an hour, 200 a day, 5 an hour per email address) and stay configurable in `app_settings.submission_limits`. No change was needed.
   - The five automated test submissions stay on staging for testing the review queue. They are to be removed before production preparation.
   - Work continues without human reviewers. The methodology page now opens with a panel that says no record has received human editorial verification, no Malayalam content has received native-speaker review, and nothing is shown as Verified until a human reviewer has checked it.
   - The creator's email address is confirmed as the contact address for general enquiries, collaboration and research.
   - Bank transfer details may be shown on the support page. They are still configuration only: the founder types them into `apps/web/.env.local` on the machine that serves the site. They are not in the repository, the tests or any document. When bank details are configured and UPI is not, the page now says "UPI is not set up yet" and points to the bank details, instead of saying nothing can be sent.
   - The creator note shows the photograph, the name, the role, LinkedIn and GitHub. The email address was removed from the note; it is on the contact page.
   - UPI details will follow from the founder. None was invented.
   - The support page says contributions are voluntary support for an independent project, that no tax receipt is issued and that no tax benefit is offered.
   - The creator's name stays in English until the founder supplies the Malayalam spelling.
   - Later the same day the founder asked for the name "Sreehari S Kartha". It is now written that way (no full stop after the initial) in the creator note and the portrait description, and it is the account holder shown with bank details unless another holder is configured. Support tests after the change: 34 tests, 34 passed.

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

| Search-engine, sharing, manifest and header tests (28 tests: desktop and phone) | 27 passed, 0 failed, 1 skipped by design (the clipboard test runs on the desktop project only) |
| The whole browser suite in the cloud, because the new security policy touches every page and the PC could not be reached (330 tests) | 321 passed, 2 failed, 7 skipped. Both failures were one test (desktop and phone): its selector for the header's language link also matched the new language link in the footer. The footer link itself worked |
| After fixing that selector and applying the founder's decisions: the two failed tests and every test touching the changed pages (116 tests) | 115 passed, 0 failed, 1 skipped by design |

The whole browser suite has not been run since those last changes; that run, with every skipped test named, is for the founder's PC.

Not tested: a person using a screen reader or keyboard only; real phones; slow networks; load; the contribution form storing a real row (the write test is skipped by default).

## 6. Security and editorial notes

- The public key can read only what the security rules allow. Anonymous visitors cannot add, approve or remove a photograph, change a record, or mark anything Verified (all tested).
- Photographs are loaded directly from Wikimedia. Wikimedia limits heavy use, and the reader's browser contacts Wikimedia. Before launch the photographs should be copied to our own storage with their credits. A failed photograph now shows a quiet mark, not a broken picture.
- Map tiles come from OpenStreetMap, a third party. The map never asks for the reader's location on its own.
- Contributions are limited in the database to 30 an hour and 200 a day across the site, and 5 an hour from one email address. There is no per-visitor limit yet, so one sender could close the form to everyone for up to an hour. That limit belongs at the hosting edge once hosting is chosen.
- The change log no longer copies a sender's name or email. It still copies the message text when a submission is edited or deleted.
- Staging holds five submissions that begin "[automated test]" (counted in the database). They were stored by the write tests and the screenshots on 28 November 2026. The founder decided to keep them for testing the review queue and to remove them before production preparation.
- Every page is sent with security headers and a content security policy (see item 10). The policy allows inline scripts for now.
- No backups are configured on staging.
- "Kshetra Sannidhi" is a working name. No registry or trademark search has been done.

## 7. What remains

### Phase 1B: finish the public foundation
1. Done: a dedicated search page across temples, deities, festivals and districts.
2. Done: festival pages, a district filter, and Malayalam months stored as data (36 of 85 festival rows name a month in their source). Still open: ritual and Ekadashi filters and confirmed yearly dates, which need data the record does not hold.
3. Done: reference numbers, the guided paths, a database limit on the queue, and the change-log privacy fix. Still open: a per-visitor limit at the hosting edge, and photograph upload.
4. Done: a contact page, six methodology sections and the footer per the master prompt. Still open: the founder's confirmation of the contact address, a Malayalam editor's review of the new text, and a public page of changes over time.
5. Done: canonical addresses and language alternates, text link previews, robots and sitemap rules (closed during the preview), sharing with WhatsApp, a web app manifest with working icons, and security headers. Still open: structured data (waits for reviewed records), preview images (wait for the brand mark and our own photograph storage), offline caching, a stricter content security policy, and the final brand assets.
6. A minimal editor sign-in and review queue, so a human can start approving records and photographs.
7. Accessibility and performance passes with a person, not only tools.
8. Copy photographs to our own storage.

### Later phases
Deeper knowledge (deity profiles, stories, trails, learning pages), optional accounts, preservation and open data. See the gap report.

## 8. Decisions waiting for the founder

1. Who the first human reviewer is, and who reviews Malayalam.
2. Decided on 28 November 2026: the brand mark is the "Sannidhi" logo (design system, section 11). Still open: a Malayalam wordmark, and a check for similar logos or registered marks, which has not been done.
3. Decided on 28 November 2026: the creator's email address is the contact address for general enquiries, collaboration and research.
4. Whether to close open sign-up on staging now.
5. Where to host a shareable preview.
6. Analytics: none, or a privacy-respecting one.
7. Backups and the Supabase plan.

8. Support page: the UPI address to receive support. The founder will supply it separately; until then UPI stays off.
9. Decided on 28 November 2026: bank transfer details may be shown. The founder still has to type them into `apps/web/.env.local` on the serving machine; they are never committed.
10. Support page: the Malayalam spelling of the creator's name (shown in English until the founder supplies it). Decided: no tax receipt or tax benefit is claimed.

Decided on 28 November 2026: four evidence labels plus a "Tradition or belief" marker; long test runs and builds go to the founder's PC; the contribution limits stand; the five test submissions stay until production preparation; work continues without waiting for human reviewers, with the lack of review disclosed.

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

After the research import, on 28 November 2026, on the code of commit `7c00a79`:

| Step | Result |
|---|---|
| Update | Bundle size and SHA-256 matched, `git bundle verify` passed, clean fast-forward from `f1dbf94` to `7c00a79` |
| Push to GitHub | The first try failed on a network error (connection reset); the retry worked. No force |
| Packages | Lockfile unchanged, so nothing was reinstalled |
| Build | Fetch cache deleted first. Passed, 741 pages, in 77 seconds |
| Type check | Passed |
| Lint | Passed |
| Database security rules | 22 tests: 21 passed, 0 failed, 1 skipped by design (the write test, which needs `KS_TEST_WRITE`) |
| Complete browser suite, both screen sizes | 384 tests: 372 passed, 0 failed, 12 skipped by design, in 4.7 minutes. The same result as the cloud run in section 10 |

The twelve skipped browser tests: in the desktop project, the contribution write test and the mobile menu test; in the mobile project, the contribution write test, the main navigation test, four desk request tests (wrong address and password, a made-up session cookie, a request from another site, every action without a session), the copy-link test and the three width tests. Each is skipped because it applies to the other screen size, is a plain request that one run covers, or needs `KS_TEST_WRITE`.

The support page's own tests ran in that suite.

## 10. Research import of 28 November 2026 (staging only)

What was imported: the second research round, which looked again at all 97 leads, and the media round, which went back over the 54 first-round records and collected videos, photographs and articles.

| Step | Result |
|---|---|
| The import rewritten as a merge | It adds and updates in place, never deletes a record or a source, and leaves alone anything a signed-in person has reviewed, edited, held or removed. Outside resources arrive as pending only |
| Rehearsal on a throwaway local database (`db/dryrun/rehearse_import.sh`) | 43 checks, all passed: the first round alone changes nothing, the trial undoes itself, a second run changes nothing, and the work of a pretend editor (an edited statement, a rewritten note, a held video, a hand-registered source, a removed link) is left alone |
| The import's own report read in full | Fixed before anything went to staging: gap lines split in two at a semicolon inside brackets, about twenty gaps listed twice in different words, three gaps wrongly marked as answered, researchers' working notes in public text (one naming a photographer), and one managing body misspelt on its source page |
| Trial on staging, first round only | Stopped itself as designed. It reported no change at all, which shows staging held exactly what the first-round files describe |
| Trial on staging, all rounds | Stopped itself as designed, with the same numbers as the rehearsal |
| The import (commit `bad834f`, 1,786,220 characters, one transaction, about 8 seconds) | Applied at 17:05 UTC |

| Changed by the import | Count |
|---|---|
| Leads made into records | 75 (72 can be shown, 3 are held for a person). 22 leads stay hidden with the researcher's reason, and 2 new leads were added |
| Records | 152 to 154 |
| Statements | 442 to 848 (406 added, 27 changed) |
| Evidence rows | 765 to 1,388 |
| Sources | 206 to 360 |
| Outside resources | 0 to 126, with 127 links |
| Names | 65 added, 39 changed, 25 removed (the list forms of 25 lead names, kept in the staff notes) |
| Map positions | 45 added |
| Festival entries | 85 to 152 |
| Change-log rows written | 2,672, none with a person as actor |

Checked on staging afterwards: nothing is marked Verified; every resource is pending and none is visible to a visitor; the 4 held records and the 3 held statements are hidden; no record has two main names in one language; every shown statement has supporting evidence; `claim_integrity_issues` returns no rows; a visitor sees 126 records, 816 statements and 334 sources and cannot read staff notes, the change log, submissions or the import's summary.

Held for a person: Kaliyattakkavu (privately owned, as before), Valliyankavu, Tulur Vanam and the Valiyakoikal temple at Pandalam; and three statements, on Mangala Devi (the interstate dispute), Lokanarkavu (the name of a community) and Kodungallur (a police matter).

Not done: nobody has watched any video the researchers recorded, so only titles and channels are stored. No human has reviewed any of the new statements.

### Checked against the new content (cloud sandbox, 28 November 2026)

| Check | Result |
|---|---|
| Build against staging | 741 pages |
| Type check and lint | Clean |
| Database security tests | 21 passed, 0 failed, 1 skipped by design |
| Browser tests, first run against the new content | Four failures. Two tests assumed that only one temple records the Thrissur Pooram, and two do now, so the tests were corrected. The layout test failed on the temples list in both languages, which was a real fault (item 1 below) |
| Complete browser suite after the fixes, in two parts on one build, both screen sizes (384 tests) | 372 passed, 0 failed, 12 skipped by design |

Found and fixed:

1. **The row of page numbers was too wide for a phone.** With 126 records the temples list has 11 pages, and the row pushed the page sideways at every width from 320 to 430 px. The row now shows the first, current and last page between two arrows below 768 px, and adds the neighbours and the words from 768 px. Measured on one line at thirteen widths in both languages.
2. **The layout test could measure too early.** A list that depends on the address is sent after the rest of its page and is put in place about a third of a second later. The test measured as soon as the page reported that it had loaded, so on those pages it sometimes measured a page without its list. It now waits for every part (`settled` in `e2e/helpers.ts`), a new test proves the wait on a long list, and the middle pages of the two long lists were added to the pages it checks.

The complete suite on the founder's PC against this content is recorded in section 9: the same counts.

## 11. Sign-in with Google and the media review (29 November 2026, staging only)

No database change was needed for either: both use what migrations 0006 and 0007 already hold.

**Sign-in with Google** (commit `4656af7`). The founder asked for Google as the only way to sign in. The desk now offers exactly the ways that are switched on in Supabase, so switching email and phone off there needs no code change. Google sign-in uses the PKCE method on the server: a one-time secret stays in an httpOnly cookie for ten minutes, only its fingerprint goes to Google, the way back is always this site's own desk, and the same staff check as before decides whether a session is kept. Order agreed with the founder: the founder adds the Google client in Supabase; once their Google sign-in reaches the desk, email and phone sign-in are switched off and public sign-up is closed.

On the founder's PC with this commit: type check and lint passed; database security rules 21 passed, 0 failed, 1 skipped by design; complete browser suite 402 tests, 383 passed, 3 failed, 16 skipped by design. The three failures were the same search-page tests in the phone-size run: the search page showed its error page for a moment while four test workers searched at once. The three passed when run again, the desktop versions passed, and 72 searches sent at once to a freshly started server in the cloud sandbox all succeeded, so the cause is most likely a slow or refused staging read on the PC's connection. It is not yet proven; the next PC run will keep the server's log so the actual error can be read.

**Media review** (commit `0de8880`). Staff read the outside resources in four lists (waiting, on hold, approved, declined) with everything the research recorded. Editors and the owner approve, hold, decline or send back each one, always with a reason that is kept for good. Approval also needs the editor's statement that they watched, listened to or read it, a named creator or publisher, and a resource that is not restricted; a restriction is shown before anything else. Researchers mark whether a resource's claims have independent support, as a staff note that is never evidence.

**Explore further.** A record page lists the outside resources an editor approved for it, apart from its statements and sources, each credited and linked to the original, with a line saying it is not a source for the page and has not been checked. A YouTube video plays on the page only when the reader presses play, from YouTube's no-cookie address, and only where the provider allows it. Nothing is approved yet, so no record shows the section until an editor approves something.

**Adding an outside resource** (commit `a929089`). Researchers and editors add a video, article or other outside material from the desk, find the records it is about by name in either script, and record its creator, publisher, date (only as precise as recorded), languages, topics, licence, what was seen of it and the claims to check. It joins the waiting list; nothing reaches readers until an editor approves it. On the founder's PC: type check and lint passed; database security rules 21 passed, 1 skipped by design; complete browser suite 414 tests, 398 passed, 0 failed, 16 skipped by design.

## 12. Malayalam Calendar and Pirannal Finder (29 November 2026, local prototype)

Approved by the founder on 29 November 2026 (start the /calendar pages). No database change: the pages calculate with the one engine in `packages/panchangam` (convention KS-Drik-Lahiri-v1), and a browser test checks that November 2026 on the page matches the 30 calculated days stored on staging (`pc_days`, migration 0008). The engine and migration 0008 came from the calendar research; migration 0009 (data foundation) is merged on the same branch.

- `/calendar`: the month as a calendar grid, Sunday first, each date showing its Malayalam date and the star at sunrise. Choosing a date (by tap, click or arrow keys) explains that day in plain words beside the month: the Malayalam date, the star and tithi at sunrise and when they end, sunrise and sunset. A short glossary explains the words used. Places: Thrissur, Thiruvananthapuram or Kasaragod, and the method in full. Every group of values carries "Calculated · confirm with the temple". Days where the sunset rule would give another Malayalam date are marked "Sources differ".
- `/calendar/YYYY-MM-DD`: one day from sunrise to sunrise, with every tithi, star, yoga and karana and its end in IST and in nazhika. Day pages are kept out of search engines because there is one for every date from 1900 to 2100.
- `/calendar/pirannal`: the Pirannal Finder, by star and month or by date of birth (and time, if known). It lists the days in the next two birth months on which the star holds at sunrise. When there are two such days, or none, it says "Sources differ" and asks the reader to ask the temple; it does not choose. A date of birth is used for that one answer and is not stored, logged or put in the address.
- Not shown until an editor has reviewed them: festival and fasting days (Ekadashi, Pradosham, Vavu and others). No horoscopes or matchmaking. Malayalam names and text are drafts.
- Navigation: "Malayalam Calendar" in the menu and footer; the crowded bar across the top shows "Calendar" ("കലണ്ടർ") so that the Malayalam header still fits at 1280 pixels.
- Open decisions left to the founder and the calendar research: Vishu 2027 (rule A gives 15 April, the sunset rule 14 April), Pradosham and Vavu rules, and which day to keep when a star falls twice in a month.

## 13. Map, contributing to a record, and tidying (29 November 2026, local prototype)

Asked by the founder on 29 November 2026 ("the map look broken", "add an option to contribute more by attaching the temple name"). No database change.

- **Map.** Leaflet's layers (z-index 400 to 1000) drew over the sticky header and its menus while the page scrolled; the map now isolates its own stacking. Places that would overlap on screen are drawn as numbered groups (each a keyboard button named "N places here") that zoom in when opened; places are drawn on their own from zoom 14. Tiles are muted towards the site's palette, popups use the site's type, and the map is taller on phones. Styles live in `apps/web/src/components/map.css`. Tests: `e2e/map.spec.ts` (every listed place is on the map once, no two groups overlap, opening a group shows more places, a place's popup links to its record, the header stays on top, accessibility audit).
- **Contributing to a record.** Each temple record has "Know more about this place?" with six kinds of contribution (history, ritual or tradition, story, source, photograph, something else), and its known gaps have "Help fill these gaps". Each link opens the contribution form with the place and kind already chosen, and the form names the place above it with a link back. Nothing a reader sends changes a record until an editor approves it.
- **Tidying.** Explore lists the Malayalam Calendar and Sources; the home page's deity index shows deities with more than one recorded place, with the rest under "All deities".

## 14. Places listed in OpenStreetMap (29 November 2026, local prototype)

Chosen by the founder on 29 November 2026 ("OSM list now, research over time"). No database change: the list is a data file in the repository, built by `scripts/build_osm_listed.py` from a public OpenStreetMap extract; details, licence and checksums in `research/osm/README.md`.

- `/listed`: 8,774 Hindu places of worship that OpenStreetMap maps in Kerala and this site has not documented, by name, district and OpenStreetMap link, searchable by name and filtered by district, 25 to a page. Each is labelled "Listed · not yet documented"; the page says nothing about them has been checked and the list is not complete. "Send what you know" opens the contribution form with the place's name and OpenStreetMap reference in the subject and "A place we have not recorded" chosen. The 63 places already documented here are left out of the list and linked to their records.
- Linked from Explore, from each district page (with that district's count) and from the temples list.
- Map: "Also show places listed in OpenStreetMap" loads the points (540 KB) only when switched on and draws them as hollow circles beneath the documented places.
- Credit on every page that shows them: "© OpenStreetMap contributors", Open Database Licence, link to openstreetmap.org/copyright.
- Tests: `e2e/listed.spec.ts`; `/listed` added to the smoke and width checks.
