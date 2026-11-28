# Kshetra Sannidhi: Data Quality Policy

This policy sets the quality rules for every record on Kshetra Sannidhi: what "good" means along eight dimensions, which checks are automated today and what they found, what a record must satisfy before it moves to the next pipeline stage, how corrections and conflicts are handled, how content is retired, which numbers are tracked, and how the first 33 records should be sampled for human review. It ends with the rules that must never be broken. It describes the system as built on staging on 28 November 2026. Anything not yet built is marked as a proposal.

**Status as of 28 November 2026.** The dataset is a prototype on the staging database: 33 researched sites, 67 candidate leads, 269 statements and 162 recorded sources. All of it was compiled with AI assistance. No record has been reviewed by a human, no statement is marked verified, and nothing has been published to production. The automated checks listed here ran on this data and reported no violations. That result shows the data is internally consistent. It does not show the data is correct.

Related documents: `docs/KSHETRA_SANNIDHI_RESEARCH_METHODOLOGY.md`, `docs/KSHETRA_SANNIDHI_SOURCE_REGISTRY.md` (generated), `docs/KSHETRA_SANNIDHI_KERALA_DISCOVERY_PLAN.md` and `research/RESEARCH_BRIEF.md`.

---

## 1. Principles

1. Quality is judged statement by statement. A site page is only as good as its weakest visible statement.
2. A status describes how a statement is sourced. Only a human reviewer can say it has been checked.
3. A missing field is better than a guessed one. Gaps are recorded as gaps.
4. Original-language material is preserved beside any translation, never replaced by it.
5. Every change to a record leaves a trace.
6. Automated checks catch inconsistency. They cannot catch a wrong fact that is consistently recorded. Human review is not optional.

## 2. Quality dimensions and rules

| # | Dimension | The rule | How it is checked today |
|---|---|---|---|
| 1 | Provenance completeness | Every visible statement has at least one evidence row that points to a source a researcher opened, with a locator and a summary in our own words. | Import script drops evidence citing unopened sources. `claim_integrity_issues` view. Security test "every visible statement has evidence from a visible source". |
| 2 | Status correctness | The status of a statement matches its evidence. `verified` requires a human reviewer. | Import script downgrades. `claim_integrity_issues` view. `guard_claim_status` trigger and `verified_needs_human_reviewer` constraint. |
| 3 | Source independence | A `multi_source` statement rests on at least two sources that are independent of each other. | Counted by source page only. Independence of publishers is a human check. See section 2.3. |
| 4 | Language integrity | Malayalam script appears only as found in a source, or is flagged. Translations are labelled by origin and never overwrite the original. | Flags and origin fields in the schema. The content itself is a human check. |
| 5 | Location accuracy | Coordinates come from a stated source, carry a method and an honest accuracy level, and fall inside Kerala. | Import bounding box. Database range constraint. Accuracy is a human check. |
| 6 | Duplicate control | One sacred place has one record. Other names are alternates on that record. | Slug uniqueness. Import candidate matching. `find_duplicate_candidates` function. |
| 7 | Freshness | Every source has an access date. Time-sensitive statements are rechecked on a schedule and retired when superseded. | Access dates are stored. Rechecking is a proposal (section 2.7). |
| 8 | Rights | No copied text beyond a short attributed quotation. No image without author, licence and source page. No systematic harvesting of a restricted source. | Quote length limit of 400 characters. Media constraints. Import accepts Wikimedia Commons images only. Use policy per source. |

### 2.1 Provenance completeness

- A statement with no evidence cannot hold a public status. The import script turns it into `unverified`, which is hidden from visitors.
- Evidence must cite a source with `was_fetched` true. A page seen only in a search result cannot support anything.
- Each evidence row needs a non-empty summary. A locator (section heading, page number or paragraph) is expected so that a reviewer can find the passage.
- Site attributes that are not claims (names, deity, managing body, festival, location, image) each carry a source reference of their own.

Current state: all 269 statements have at least one evidence row, 459 evidence rows in total, and every cited source is opened.

### 2.2 Status correctness

The requirements per status are set out in the methodology, section 2.1. The rules that matter most:

- `verified` is reserved for human reviewers. The import script will not emit it, the trigger rejects it from any user without the reviewer role, and the table constraint rejects it without a reviewer, a date and review state `human_reviewed`.
- `multi_source` needs two accountable sources and `single_source` needs one. Accountable means opened, reliability `high` or `medium`, and not `lead_only`.
- A legend is `traditional_account` even when an official website tells it.
- A statement supported only by lead sources is `unverified`.

Current state: 0 verified, 62 multi-source, 159 single-source, 36 traditional, 11 disputed, 1 unverified.

### 2.3 Source independence

Two sources are independent when neither is derived from the other and they are not published by the same organisation. The research brief says two pages from one organisation count as one source and that a site copying Wikipedia does not count.

This is the weakest automated area. The import script and the integrity view count distinct source pages. They do not compare publishers and cannot detect copying. Manual analysis of round 1 found:

- No `multi_source` statement rests on pages from a single website.
- Seven `multi_source` statements about Parassinikadavu rest on Kerala Tourism together with Incredible India only. Another round 1 researcher judged Incredible India to parallel Kerala Tourism closely and did not count it as independent. These seven should be treated as single-source until a reviewer decides.
- The most common pairing behind `multi_source` statements is Kerala Tourism with Onmanorama (13 statements), then Kerala Tourism with a temple's own Devaswom website.

Proposal: add a publisher-level check to the import script and the integrity view (two accountable sources with different registered publishers), and a reviewer-maintained list of publisher pairs that are not independent. Not built.

### 2.4 Language integrity

- A Malayalam-script name is stored with `as_found_in_source` and its source. If the flag is false, the name is provisional.
- Researchers do not transliterate names into Malayalam.
- A translation row records its origin (`human_translation` or `machine_translation`), its translator and its review state. A translation marked reviewed must name the reviewer.
- The English statement and the Malayalam translation are separate rows. Editing one never rewrites the other silently.
- Quotations keep their language and script.

Current state: 5 of 33 sites have a Malayalam-script name, 4 as found and 1 normalised. All 269 statements have a machine translation and none has been reviewed. The Malayalam names of deities in the shared list were drafted by the build assistant and are unreviewed.

### 2.5 Location accuracy

- Coordinates are recorded only when an opened page states them. Coordinates from Wikipedia or OpenStreetMap are allowed only as `tertiary_reference` with accuracy `approximate`.
- Accuracy is one of `exact_structure`, `premises`, `locality`, `approximate` or `unknown`. A point is `approximate` until someone checks it against imagery or on the ground.
- The import drops points outside latitude 8.0 to 13.0 and longitude 74.5 to 77.7.
- District and locality must be supported by a source. District is mandatory.

Current state: 19 of 33 sites have coordinates, all stated by Kerala Tourism pages and all `approximate`. None has been checked on a map.

### 2.6 Duplicate control

- Each site has a unique slug. A second raw record with the same slug is skipped and reported.
- A candidate whose distinctive name words match a researched site in the same district is not added.
- `find_duplicate_candidates` compares names within the same district and language by text similarity (default threshold 0.55) and compares positions (default 200 metres). It is available to signed-in staff.
- A suspected pair is resolved by a person: merge, keep both with a note, or mark one as an alternate name. No automatic merge exists, by design.

Current state: the function returned no pairs on staging at thresholds 0.6 and 300 metres.

### 2.7 Freshness

- Every source stores the date it was accessed. All round 1 sources were accessed on 28 November 2026.
- Statements about administration, visiting rules, festival dates in a given year, court proceedings and protection status go out of date. They should be rechecked at least once a year and whenever a correction arrives. This schedule is a proposal and no reminder system is built.
- When a statement is superseded it is marked `outdated` and linked to its replacement with a `supersedes` relation. It is not deleted.

### 2.8 Rights

- Text is summarised in our own words. A quotation is short, exact, attributed and limited by the database to 400 characters. The brief asks for under 25 words.
- An image needs an https address, its source page, an author and a licence. The import accepts only Wikimedia Commons files.
- A source marked `restricted_check_first` is not harvested as a list without reading its terms or obtaining permission. The Cochin Devaswom Board's terms, as recorded by the registry researcher, forbid automated data collection without written consent.
- The registry records usage terms as researchers saw them. A person must read the live terms before any reuse beyond citation.

Current state: no images, 12 quotations (7 in Malayalam), none yet compared with the live page.

## 3. Automated checks and what they found

| Check | Where | What it does | Result on round 1 data |
|---|---|---|---|
| Import safeguards | `scripts/build_research_import.py` | Blocks `verified`, drops evidence from unopened sources, downgrades statuses that lack accountable sources, sets the site stage, drops out-of-Kerala coordinates and non-Commons images, skips duplicate slugs and records without district or English name, labels unopened leads. | Report lists no corrections or flags. |
| `claim_integrity_issues` | View, migration 0003 | Lists statements whose status is not backed by enough sources: multi-source with fewer than two accountable sources, single-source or verified with none, tradition, dispute or outdated with no supporting source. | 0 rows on staging. |
| `find_duplicate_candidates` | Function, migration 0003 | Lists pairs of sites that look alike by name or sit close together. | 0 pairs at 0.6 similarity and 300 metres. |
| `site_quality` | View, migration 0003 | Per site: missing Malayalam name, English name, location, presiding deity, festival, managing body, image, summary; statement count; unreviewed statements; recorded gaps. | Used for the metrics in section 8. |
| `research_coverage` | Function, migration 0003 | Counts per district and pipeline stage without exposing lead names. | 10 of 14 districts have a researched site. |
| Table constraints | Migration 0001 | Reviewed needs reviewer. Published needs publisher. Restricted never published. Family temple needs restriction or authorisation. Verified needs reviewer. Statement length. Quote length. Source code format. Media needs author and licence. Coordinates in range. | No violations reported. The staging counts match the import report. |
| Guard triggers | Migration 0002 | Only reviewers mark human-reviewed or verified. Only editors publish or change a published site. Reviewer and publisher are stamped automatically. | Partly tested. The security tests below confirm that an anonymous visitor cannot promote a statement or write a record. Behaviour for signed-in staff roles has not been tested, because no test accounts exist. |
| Audit triggers | Migration 0002 | Every insert, update and delete on research tables is written to `audit_log` with old and new values and the actor. | Installed by the migration. Its coverage of the import run was not checked for this document. |
| Row-level security | Migration 0002 | Visitors see only public records, public statuses and opened sources. Candidates, unverified statements, unopened sources and submissions are hidden. | 0 tables without row-level security. |
| Security tests | `apps/web/tests/rls.test.mjs` | Run as an anonymous visitor against staging: hidden data stays hidden, visitors cannot write, cannot promote a statement to verified, and cannot submit a pre-approved correction. | 13 passed, 1 skipped. The skipped test writes a marked test row and runs only when explicitly enabled. |
| Browser tests | `apps/web/e2e/` | Smoke, user flows and accessibility on the web application. | Full run on the final build at about 08:23 UTC on 28 November 2026: 103 passed, 1 skipped. An earlier run had 1 failure caused by an error in the test itself, which was corrected. |

Honest reading of these results: every automated check passed, and the checks found nothing to correct in round 1. The problems that are known were found by reading the data, not by a check: weak independence in seven statements, one Malayalam name counted as "seen in a source" although it was normalised, one source counted as opened although only a script notice was returned, three sites typed `kavu` from their names, and one privately owned site that needs a privacy decision. Section 11 lists them. Each is a candidate for a new automated check.

## 4. Acceptance criteria by pipeline stage

A record may enter a stage only when every line for that stage holds.

**Candidate**

- Has a name, a district and the source where it was seen.
- States whether that source was opened.
- Carries no descriptive statements.
- Is not visible to the public.

**In research**

- A researcher is assigned or the import produced no publishable statement.
- Not visible to the public.

**Source-supported**

- At least one statement with a public status.
- Every public statement has evidence from an opened source, and its status satisfies the integrity rules.
- An English primary name, a district and a site type.
- Every Malayalam-script string carries its `as_found_in_source` flag.
- Gaps are listed.
- All rows are marked with their origin (`ai_assisted`, `human_research`, `community` or `import`) and review state `unreviewed`.
- `claim_integrity_issues` returns nothing for the site.

**Human-reviewed**

- A named reviewer has completed the checklist in the methodology, section 12.
- Every date, number, quotation and Malayalam string has been compared with the live source.
- Independence has been confirmed for every multi-source statement.
- Coordinates have been checked against a map and the accuracy level set.
- The duplicate check has been run.
- Privacy has been checked. A privately owned or family site is restricted or has recorded authorisation.
- A review entry exists in `verification_reviews` with the decision and notes.
- Statements the reviewer personally checked may be set to `verified`. Others keep their sourcing status.

**Published**

- The record is human-reviewed.
- An editor, who is not the only person to have worked on the record, approves publication. The two-person rule is a proposal. The database requires the editor role but does not yet require a second person.
- Sensitivity is `public`.
- No statement visible on the page is `unverified`, `rejected` or `community_contributed`.
- Any machine translation shown is labelled as such.
- Any image has author, licence and source page shown.
- The target is production only with the founder's explicit approval for that release.

## 5. Corrections

**Submissions.** Anyone can send a correction, new information, a new site suggestion or an image offer through the public form. It is stored in `submissions` with status `new`. The database refuses a submission that arrives with a status other than `new` or with moderator fields filled in. A message must be between 10 and 5,000 characters. A submission never changes a record directly.

**Privacy of submissions.** Only the submitter and staff with the reviewer role can read a submission. Names and email addresses of submitters are never shown publicly.

**Moderation.** A reviewer triages each submission: `triaged`, then `accepted`, `rejected` or `spam`, with a moderator note. Accepting a submission means "worth acting on". It does not make the submitted statement true.

**Acting on an accepted correction.**

1. Find a source. If the submitter gave a link or reference, open it and assess it like any other source.
2. If an accountable source supports the correction, edit or add the statement with normal evidence.
3. If no accountable source can be found but the information is plausible and useful, it may be recorded as `community_contributed`, which is not shown to visitors, until it is sourced.
4. If the correction contradicts an existing sourced statement and has its own accountable source, record both as `disputed` (section 6).
5. If the existing statement was simply wrong, mark it `rejected` with a note. Do not delete it.

**Audit trail.** Every change to a site, statement, evidence row or source is written to `audit_log` with the previous and new values, the user and the database role. Editors can read the log. Review decisions are stored separately in `verification_reviews` with the status before and after.

**Corrections from a temple or managing body.** A correction from the institution responsible for a site carries weight, but it is still recorded with a source: the institution's website, a letter or a named communication kept on file. How such communications are stored is a proposal and no process exists yet.

## 6. Recording conflicts

When two accountable sources disagree, the platform records the disagreement and does not resolve it.

1. Each version is a separate statement with status `disputed` and its own evidence.
2. Each carries a conflict note that says what the other version is and who states it.
3. The two are linked with a `conflicts_with` relation in `claim_relations`. The table exists, but the round 1 import does not write these links, so the current disputes are connected only by their conflict notes. Adding the links is outstanding work.
4. Evidence can also be recorded as contradicting a statement (`supports` false), so that a source that disagrees appears on the statement it disagrees with.
5. Wording names the source: "Kerala Tourism states ...", "Onmanorama reports ...".
6. A reviewer may add scholarly context but does not delete the weaker version unless it is shown to be an error, in which case it becomes `rejected`.

Current state: 11 disputed statements on 6 sites, 12 conflict notes and 11 contradicting evidence rows. The disputes concern the early history of Sree Padmanabhaswamy Temple, the founding of Chettikulangara, the age of the Kallil cave temple, the chronology at Kalpathy, the open days of Kaliyattakkavu and one architectural point at Parassinikadavu. In one case (Chettikulangara) both versions come from the same document, which should be reviewed first.

Internal inconsistencies inside one source (a title that disagrees with the body, or two dates on one page) are recorded in the research notes for the reviewer and are not turned into a public dispute until checked on the live page. Round 1 researchers noted several of these on Kerala Tourism pages.

## 7. Deprecation

Nothing that was once visible is silently deleted.

| State | Applies to | When | Effect |
|---|---|---|---|
| `outdated` | Statement | It was correct or was stated by a source but has been superseded (new management, changed timings, a court decision). | Remains visible, marked as outdated, linked to its replacement by `supersedes`. |
| `rejected` | Statement | A reviewer found it unsupported or wrong. | Hidden from visitors. Kept with the reviewer's note. |
| `archived` | Site | The record should no longer be used: a duplicate after merging, a site recorded in error, or a withdrawal requested by those responsible for a private site. | Hidden from visitors. Kept for the record. Only an editor can archive a published site. |
| Source withdrawn | Source | A page disappears or is found unreliable. | The source stays in the registry with a note. Its reliability is lowered, and every statement that relied on it is re-evaluated. A dead link is not a reason to delete evidence. |

Deleting a site needs the admin role. Deletion is for test rows and legal removal requests only. The research import no longer deletes anything: since 28 November 2026 it is a merge that adds and updates AI-imported rows in place and leaves alone every record a person has worked on. The condition set earlier for starting human review, that the import must never overwrite a reviewed record, is now met and is rehearsed before every import (`db/dryrun/rehearse_import.sh`).

## 8. Metrics

Values are for the round 1 dataset on staging, taken from `research/export/` and from checks reported by the build lead on 28 November 2026. Targets are proposals for the founder to confirm.

| Metric | Current value | Proposed target before first production release |
|---|---|---|
| Researched sites | 33 | Set by the discovery plan |
| Sites human-reviewed | 0 of 33 | 100% of sites to be published |
| Sites published to production | 0 | Founder decision |
| Districts with at least one researched site | 10 of 14 | 14 of 14 |
| Candidate leads | 67 | No target |
| Candidates whose source page was not opened | 12 of 67 | 0 before research starts on them |
| Statements | 269 | No target |
| Statements verified by a human | 0 | Every statement shown on a published page reviewed |
| Multi-source statements | 62 (23%) | Rising |
| Single-source statements | 159 (59%) | Falling |
| Traditional accounts | 36 (13%) | No target |
| Disputed statements | 11 (4%) | No target. Disputes are information. |
| Unverified statements | 1 | Hidden. No target. |
| Statements per site | 3 to 18, mean 8.2 | At least 5 |
| Sites with fewer than 5 statements | 2 | 0 |
| Integrity issues (`claim_integrity_issues`) | 0 | 0 |
| Suspected duplicate pairs | 0 | 0 unresolved |
| Import corrections and flags | 0 | All explained |
| Sites resting on a single page | 13 of 33 | 0 on published sites |
| Sites resting on a single publisher | 17 of 33 | Under 20% |
| Sites with at least one multi-source statement | 15 of 33 | 100% of published sites |
| Sources recorded | 162 | No target |
| Sources opened | 125 (77%) | No target |
| Opened sources that can support a statement | 119 | No target |
| Opened sources not yet cited | 40 | Reviewed and either used or noted |
| Share of opened sources from one website (Kerala Tourism) | 63 of 125 (50%) | Under 30% |
| Sites with a Malayalam-script name | 5 of 33 (4 as found in a source) | 100% of published sites, confirmed by a Malayalam reader |
| Machine translations reviewed | 0 of 269 | 100% of those shown on published pages |
| Sites with coordinates | 19 of 33 | 100% of published sites |
| Coordinates better than `approximate` | 0 of 19 | 100% of published sites checked on a map |
| Sites with a licensed image | 0 of 33 | Founder decision |
| Sites with a managing body | 9 of 33 | 100% where a source states it |
| Sites with a presiding deity | 31 of 33 | 100% where applicable |
| Sites with at least one festival | 28 of 33 | No target |
| Recorded gaps | 186 across 33 sites | Falling per site |
| Quotations compared with the live page | 0 of 12 | 100% |
| Tables without row-level security | 0 | 0 |
| Security tests | 13 passed, 1 skipped | All passing |

## 9. Review sampling plan for the 33 records

At this size the plan is a census with an order of work, not a sample. Every record is reviewed before it can be published. The order puts the highest risk first. Sampling proper begins when the dataset grows (section 9.3).

### 9.1 Items checked on every record, without exception

| Item | Count in round 1 | Check |
|---|---|---|
| Malayalam-script site names | 5 | Compare with the source letter by letter. Start with Thirunavaya, which was normalised. |
| Malayalam quotations | 7 | Compare with the live page. Remove if not exact. |
| Other quotations | 5 | Same. |
| Statements containing a digit (dates, years, counts, measurements) | 75 | Compare each figure with the live page. |
| Disputed statements | 11 | Confirm both versions, wording and conflict notes. |
| Unverified statement | 1 | Decide: find a source, or reject. |
| Multi-source statements | 62 | Confirm the sources are independent. Start with the seven on Parassinikadavu. |
| Traditional accounts | 36 | Confirm the wording presents them as tradition. |
| Coordinates | 19 | Check on a map and set accuracy. |
| Managing bodies | 9 | Confirm from the source. Check that no private individual is named. |
| Machine translations to be shown | 269 | Review, or keep labelled as machine translation. |

### 9.2 Order of work

1. **Privacy first (1 site).** Kaliyattakkavu is described by its sources as privately owned and subject to litigation. Decide whether it stays visible on staging, is restricted, or waits for authorisation, before any other review.
2. **Single-page records (13 sites).** Each rests on one page. For each, either find a second independent accountable source or accept and label the record as single-source.
3. **Other single-publisher records (4 more sites, 17 in total).** Same treatment.
4. **Records with disputes (6 sites).** These carry the most sensitive wording.
5. **Records with the most statements (Sree Padmanabhaswamy Temple with 18, Kaliyattakkavu with 13, then the three Kannur sites with 12 each).** More statements mean more places for a digest error.
6. **Type and identity checks.** The three sites typed `kavu` from their names (Lokanarkavu, Pisharikavu, Valliyoorkavu), the two sites with no presiding deity, and the Jain temples, where the deity and managing body fields need care.
7. **The remaining records.**

### 9.3 When the dataset grows

Proposal, to be confirmed once the reviewer capacity is known:

- Full review remains mandatory before publication. Sampling never replaces it.
- In addition, a second reviewer re-checks a random 10% of newly reviewed records each month, and every record whose reviewer changed more than five statements.
- If the second reviewer finds a factual error in more than one record in ten, the whole batch is reviewed again.
- Every record is re-read once a year for freshness.

## 10. What must never happen

These are the founder's non-negotiable rules for the project. They are reproduced exactly. Every policy above exists to enforce one or more of them.

1. Never fabricate temple records.
2. Never fabricate historical references.
3. Never invent successful tests.
4. Never silently replace original-language information.
5. Never publish unverified claims as facts.
6. Never expose secrets.
7. Never modify production without explicit approval.
8. Never delete existing work without authorization.
9. Never overwrite the founder's existing project without understanding it.
10. Never make public legal or trademark claims.
11. Never claim the platform covers every temple.
12. Never use copyrighted content without appropriate rights.
13. Never sacrifice long-term maintainability for superficial sprint output.
14. Never confuse a prototype with a production-ready system.

How the data rules map to them:

| Rule | Data safeguard |
|---|---|
| 1, 2 | Nothing from memory. Evidence must cite an opened source. Unopened leads are private and cannot support a statement. |
| 3 | Test results in this document are reported with their counts, including the skipped test. |
| 4 | Original names, quotations and statements are stored separately from translations, with origin and review state. |
| 5 | `verified` is reserved for human reviewers by trigger and constraint. Statuses are shown on every statement. AI cannot publish. |
| 6 | No key, password or token is stored in research files, exports or documents. Configuration is referred to by environment variable name only. |
| 7 | The research import is written for staging. Production is not touched without explicit approval. |
| 8 | Statements are marked outdated or rejected, and sites archived, instead of deleted. The audit log records every change. |
| 11 | Coverage is always reported with counts and gaps. No page or document claims completeness. |
| 12 | Summaries in our own words, short quotations, licensed images only, use policy per source. |
| 14 | Every page and export of this dataset says it is AI-assisted and unreviewed. |

## 11. Open data issues from round 1

Found by reading the data. Each needs a human decision or a fix.

| # | Issue | Where | Action |
|---|---|---|---|
| 1 | The import report counts 5 sites with a Malayalam name "seen in a source". For Thirunavaya the raw record says the name was normalised and not as found. | `research/export/import_report.md`, `research/raw/group_D.json` | Count only names flagged as found. Confirm the name. |
| 2 | Seven multi-source statements rest on Kerala Tourism and Incredible India only. | `research/raw/group_E.json`, Parassinikadavu | Reviewer decides independence. Downgrade if not independent. |
| 3 | One source is stored as opened and public although the page returned only a script notice. It supports no statement. | `research/raw/group_A.json`, source for spst.in | Mark as not opened. |
| 4 | A privately owned shrine is visible on staging, and its managing body field holds a description of an ownership dispute. | `research/raw/group_D.json`, Kaliyattakkavu | Privacy and authorisation decision. Reword the field. |
| 5 | The export of sites does not carry the `as_found_in_source` flag or the quotations. | `research/export/kerala_sites.json` | Add both to the export so reviewers can work from it. |
| 6 | Three sites are typed `kavu` because of their names. | `research/raw/group_D.json` | Confirm the type from sources. |
| 7 | Two sites have no presiding deity recorded, and one records a protection status and managing body from a single tourism page. | Manapullikavu and Bathery Jain Temple | Find sources or record as gaps. |
| 8 | Twelve candidates come from pages never opened. | `research/export/kerala_candidates.csv`, Kollam, Pathanamthitta, Kasaragod | Open the pages before any research on them. |
| 9 | Forty opened sources support no statement. | `research/export/source_registry.csv` | Use them or note why not. |
| 10 | Disputed statements are not linked to each other with `conflicts_with` relations. | `scripts/build_research_import.py` | Write the relation when two disputed statements name each other. |
