# Kshetra Sannidhi: Research Methodology

This document describes how research on temples and other sacred places is carried out for Kshetra Sannidhi: what counts as evidence, which sources may support a statement, how a record moves from a name on a list to a published page, what AI research assistants may and may not do, and what a human reviewer must check before anything is marked verified. It describes the method that was actually used for the first research round on 28 November 2026 and the rules the database and the import script enforce. Where something is a proposal and not yet practice, it says so.

**Status as of 28 November 2026.** Round 1 is complete and loaded on the staging database only. It holds 33 researched sites in 10 of Kerala's 14 districts, 67 candidate leads, 269 statements and 162 recorded sources (125 opened, 37 not opened). Every record was compiled with AI assistance. No record and no statement has been reviewed by a human, none is marked verified, and nothing is published to production. Round 2 was starting when this was written.

Related documents: `research/RESEARCH_BRIEF.md` (the instructions given to researchers), `docs/KSHETRA_SANNIDHI_DATA_QUALITY_POLICY.md`, `docs/KSHETRA_SANNIDHI_SOURCE_REGISTRY.md` (generated) and `docs/KSHETRA_SANNIDHI_KERALA_DISCOVERY_PLAN.md`.

---

## 1. Purpose

The platform's value depends on one thing: a reader must be able to tell, for every statement about a sacred place, where it came from and how far it can be trusted. Temple history in Kerala mixes inscriptions, state manuals, court records, oral tradition, festival literature and a great deal of repeated web text. A page that blends these into one confident paragraph destroys the difference between them.

The method therefore has four aims.

1. Record each statement separately, with its sources, instead of writing free prose first.
2. Keep tradition, documented history and disagreement visibly apart.
3. Make it mechanically hard to present an unchecked statement as a checked one.
4. Leave a trail that lets a later reviewer repeat the check.

The method does not aim to settle historical questions. It records what accountable sources say and where they disagree.

## 2. The evidence model

Research is stored as four linked kinds of record.

| Record | What it is | Table |
|---|---|---|
| Site | The identity of one sacred place: names, type, district, locality, location, deities, festivals, managing body. | `sacred_sites` and its child tables |
| Claim | One statement about a site, of one type (location, deity, history, founding, legend, architecture, inscription, festival, ritual and so on), between 10 and 2,000 characters. | `claims` |
| Evidence | The link between one claim and one source: where in the source to look, a summary in our own words of what it says, whether it supports or contradicts the claim, and optionally a short exact quotation. | `claim_evidence` |
| Source | One page, document or book, with publisher, category, reliability tier, use policy and whether a researcher actually opened it. | `sources` |

A claim never stands alone. Its status says how well it is supported, and the status is checked against the evidence rows by the import script and by a database view.

### 2.1 Claim statuses and what each requires

| Status | Meaning | Minimum requirement | Who may set it | Shown to the public |
|---|---|---|---|---|
| `verified` | A human reviewer checked the statement against its sources. | At least one accountable source, a named reviewer, a review date and review state `human_reviewed`. | Reviewers only. The database refuses it from anyone else. | Yes |
| `multi_source` | Two or more independent accountable sources say it. | At least two accountable sources with supporting evidence. | Researcher or import | Yes |
| `single_source` | Exactly one accountable source says it. | At least one accountable source. | Researcher or import | Yes, labelled as resting on one source |
| `traditional_account` | Folklore, legend or belief, worded as tradition. | At least one supporting source of any tier that was opened. | Researcher or import | Yes, labelled as tradition |
| `disputed` | Sources disagree. Each version is its own claim with a note explaining the conflict. | At least one supporting source for each version. | Researcher or import | Yes, labelled as disputed |
| `community_contributed` | Supplied by a member of the public and accepted by a moderator, not yet independently sourced. | A moderated submission. | Staff, after moderation | No. Staff only until it is sourced. |
| `unverified` | Only lead-only sources say it, or the page was never opened. | None. | Anyone on staff | No |
| `outdated` | Was true or was stated, but has been superseded. | Kept with at least one supporting source. | Staff | Yes, marked as outdated |
| `rejected` | Checked and found unsupported or wrong. | Kept for the record. | Reviewers | No |

"Accountable" has a precise meaning that the code applies: the source was opened by a researcher, its reliability is `high` or `medium`, and its use policy is not `lead_only`.

In round 1 the 269 statements divide into 159 `single_source`, 62 `multi_source`, 36 `traditional_account`, 11 `disputed` and 1 `unverified`. None is `verified`.

## 3. Source tiers

### 3.1 Sources that can support a statement

In descending order of weight, as set out in the research brief:

1. The temple's own website or the website of its Devaswom or Devaswom Board.
2. Government sources: Kerala Tourism, district administration websites, the State Department of Archaeology, the Archaeological Survey of India and Census publications.
3. Scholarly work: journal articles, theses and university publications.
4. Books with identifiable authors and publishers, including the old state manuals and gazetteers.
5. Established newspapers, in English or Malayalam.
6. Cultural institutions such as Sahapedia, IGNCA and the Kerala Folklore Academy.

A high tier describes the kind of publisher. It is not a judgement that every sentence is established history. Round 1 researchers noted repeatedly that official tourism pages mix legend with undated claims of antiquity. Such sentences are recorded as tradition or attributed to the source by name.

### 3.2 Sources that are leads only

Wikipedia, Wikidata, Wikimedia Commons descriptions, OpenStreetMap, travel blogs, listing sites and any page that copies one of them are used to discover what to look for. They never support a statement on their own. A statement found only in a lead source is stored as `unverified` and stays hidden from the public.

### 3.3 Independence

Two sources count as two only if they are independent. The brief sets these rules: two pages from the same organisation count as one source, and a site that copies another does not count separately. This is a judgement the researcher makes. The import script counts distinct source pages, not distinct publishers, so it cannot check independence. Section 13 records where this left a known weakness.

### 3.4 Use policy

Reliability and permission are separate questions. Each source also carries a use policy (`cite_and_summarise`, `open_licence_attribution`, `public_domain`, `restricted_check_first` or `lead_only`). The default is to summarise in our own words and cite. The source registry lists the terms recorded for each source.

## 4. Record workflow

A site record moves through six stages. The database stores the stage in `sacred_sites.status`.

| Stage | Meaning | What it takes to enter | Who may move a record here | How it is enforced |
|---|---|---|---|---|
| `candidate` | A name seen in a list or a search result. No research done. | A name, a district and the source where it was seen. | Researcher, or the import script | Row-level security: researcher role or higher |
| `in_research` | Someone is working on it, or research produced nothing publishable yet. | A researcher has started, or no statement survived the import checks. | Researcher, or the import script | Row-level security |
| `source_supported` | At least one statement with a public status survives, each tied to opened sources. | The import checks in section 11 pass. | Researcher, or the import script. This stage says "sources were found", not "a person checked". | Import script rules, the `claim_integrity_issues` view |
| `human_reviewed` | A named reviewer has gone through the record using the checklist in section 12. | Reviewer identity and review time recorded. | Reviewer role or higher only | `guard_site_status` trigger and the `reviewed_needs_reviewer` constraint |
| `published` | Approved for the public site. | A human-reviewed record, a named publisher and time, sensitivity `public`. | Editor role or higher only | `guard_site_status` trigger, `published_needs_publisher` and `restricted_never_published` constraints |
| `archived` | Withdrawn from use but kept. | A decision by an editor. | Editor | Only editors may change a published record |

Three points follow from this table.

- An AI research assistant can take a record no further than `source_supported`. The two steps after it need a signed-in human with the reviewer or editor role.
- The staging site currently shows `source_supported` records to visitors through a preview setting (`public_min_record_status`), with labels saying that the content is AI-assisted and unreviewed. That setting exists for the prototype. On production the intended threshold is `published`. This is a decision for the founder and is not implemented on production.
- The import runs through a privileged database session without a signed-in user, so the role triggers do not apply to it. The table constraints still do: even the import cannot create a `human_reviewed` record without a reviewer, a `published` record without a publisher, or a `verified` claim without a reviewer. The import script also refuses to emit those statuses at all.

## 5. How AI is used, and its hard limits

Round 1 was carried out by six AI research assistants working in parallel: five covering groups of districts and one compiling the source registry. Each followed `research/RESEARCH_BRIEF.md` and wrote one JSON file in `research/raw/`.

What the assistants do:

- search for pages, open them, and record what the pages say as separate claims with evidence;
- write summaries in their own words and short draft summaries for each site;
- produce a machine translation of each statement into Malayalam, labelled as such;
- list what they could not find, so that gaps are recorded instead of filled.

What they must never do, and how each limit is held:

| Limit | How it is held |
|---|---|
| Record nothing from memory. Every fact must come from a page opened in that session. | Brief rule. Evidence that cites an unopened source is dropped by the import script. |
| Never mark anything `verified`. | Brief rule, import script (stored as `unverified` if attempted), database trigger and constraint. |
| Never publish. | Only the editor role can publish. Assistants have no such role. |
| Never invent a source, a quotation, a date, a name in Malayalam script or a coordinate. | Brief rule. Checked by the human reviewer. It cannot be fully checked by code. |
| Never record private family information or details of living private individuals. | Brief rule and reviewer check. |
| Never certify a historical claim. | Statuses describe sourcing, not truth. Only people verify. |

### 5.1 The digest caveat

The assistants did not read raw pages. The page-reading tool returns a model-written digest of each page. This matters:

- Spellings, dates, figures and Malayalam strings in the digest can differ from the live page.
- A quotation is only recorded when the digest presented it as verbatim, and even then it has not been compared with the page by a person.
- Counts taken from long lists (for example the number of temples in a Board's diary) are approximate.

For this reason every date, number, quotation and Malayalam string in round 1 must be compared with the live page by a human before the record is marked `human_reviewed`. Round 1 holds 12 quotations, 7 of them in Malayalam.

## 6. Folklore, disputed accounts and dates

**Tradition.** Legends, origin stories and beliefs are part of what a sacred place is, and they are recorded. They are given the status `traditional_account` and worded so that the source of authority is clear, for example "According to tradition ..." or "The temple's own account says ...". They are never reworded as historical fact. A tradition found only on a tourism page is still a tradition.

**Disagreement.** When accountable sources disagree, each version becomes its own `disputed` claim, with its own evidence and a conflict note that names the other version. Neither version is dropped and the platform does not pick a winner. Round 1 recorded 11 disputed claims on six sites. They cover the early history of Sree Padmanabhaswamy Temple, the founding of Chettikulangara, the age of the Kallil cave temple, the chronology of the Kalpathy temple, the number of days Kaliyattakkavu is open, and one architectural point at Parassinikadavu.

**Dates.** A date is recorded only as the source gives it, with the source named in the statement when the date is uncertain ("Kerala Tourism dates the temple to ..."). Undated phrases such as "more than a thousand years old" are recorded as the source's wording or as tradition, not converted into a century. Malayalam-era dates and festival timings by Malayalam month are kept as stated. A Gregorian equivalent is added only when a source gives one.

**Inscriptions.** An inscription claim needs a source that identifies the inscription. Round 1 has two inscription claims. Neither has been checked against an epigraphic publication.

## 7. Malayalam and other original-language material

The rule is that original-language information is preserved and never silently replaced.

- A name in Malayalam script is recorded only if the researcher saw it in Malayalam script in an opened source. It is stored with the flag `as_found_in_source` and the source where it was seen.
- Researchers do not transliterate English names into Malayalam themselves. A missing Malayalam name is recorded as a gap.
- If a Malayalam name had to be normalised from an inflected form in running text, it is stored with `as_found_in_source` set to false and must be confirmed by a Malayalam reader.
- Quotations keep their original language and script, with the language recorded.
- Machine translations of statements into Malayalam are stored separately from the English statement, in `claim_translations`, with origin `machine_translation` and translator `ai-research-agent`. The public site labels them as machine translations. They are a reading aid, not content.
- The Malayalam names of deities in the shared deity list were drafted by the build assistant from a small vocabulary inside the import script. They have not been reviewed and need a Malayalam editor.

Round 1 result: 5 of 33 sites have a Malayalam-script name. Four were seen as written in a source. One (Thirunavaya Navamukunda Temple) was normalised from an inflected caption and is flagged for confirmation. All 269 statements have a machine translation, none reviewed.

## 8. Coordinates and accuracy

Coordinates are recorded only if an opened page states them. Each location carries a method and an accuracy level.

| Field | Values | Rule |
|---|---|---|
| Method | `stated_in_source`, `tertiary_reference`, `field_survey`, `map_derived`, `geocoded` | The import accepts only the first two. Coordinates taken from Wikipedia or OpenStreetMap are `tertiary_reference`. |
| Accuracy | `exact_structure`, `premises`, `locality`, `approximate`, `unknown` | Anything not checked on the ground or against imagery is `approximate`. |

The import drops any point outside a bounding box around Kerala (latitude 8.0 to 13.0, longitude 74.5 to 77.7). The database enforces a wider box for India.

Round 1 result: 19 of 33 sites have coordinates. All 19 are `stated_in_source` with accuracy `approximate`. They are the figures printed on Kerala Tourism pages and have not been checked against a map. They should be treated as "near here", not as the position of the sanctum.

## 9. Images and licences

An image may be attached to a record only if all of the following hold: it is hosted on Wikimedia Commons, the researcher opened its file page, and the file page states an author and a free licence. The import script rejects any image that does not come from Commons with an author, a licence and a file page address. The database requires an https address, the source page, the author and the licence for every media row.

No image from a temple website, a tourism website, a newspaper or a search result is used. Their terms are recorded in the source registry as all rights reserved or restricted.

Round 1 result: no Commons file page could be opened, so no site has an image. This is a recorded gap, not an oversight.

## 10. Privacy and sensitive sites

- No private family information is recorded. No names of living private individuals are recorded, including trustees, priests, owners and contact persons. No personal phone numbers are recorded.
- A family shrine, a private sarpa kavu or any place of worship that is not open to the public is recorded only with authorisation from those responsible for it. The database enforces part of this: a site of type `family_temple` must either be marked `restricted` or carry a recorded publication authorisation, and a `restricted` site can never be published.
- Restricted rituals and inner-sanctum practices are described only as far as an accountable public source describes them.
- Public roles held by institutions (a Devaswom Board, a trust, a court-appointed committee) may be recorded as the managing body when an accountable source states it.

Round 1 example: the researcher for Kaliyattakkavu left out the name of the owning family, the names of living trustees and a named contact with a phone number, all of which appeared in sources. That record still needs a human decision, because the sources describe the kavu as privately owned.

## 11. The import step and its mechanical safeguards

Research files do not go into the database directly. `scripts/build_research_import.py` reads every file of every round (`research/raw/`, `research/leads-round/out/` and `research/media-round/out/`), applies fixed rules, and writes an SQL file for staging, the export files in `research/export/` and a report of everything it changed. These rules apply whatever a researcher wrote.

| Safeguard | Rule in the script |
|---|---|
| No machine verification | A claim arriving as `verified`, or with any status outside the allowed set, is stored as `unverified` and reported. |
| Evidence must be opened | Evidence that cites a source no researcher opened is dropped and reported. |
| Status must match evidence | `multi_source` with fewer than two accountable sources becomes `single_source` or `unverified`. `single_source` with none becomes `unverified`. A tradition or dispute with no evidence becomes `unverified`. |
| Stage must match content | A site is `source_supported` only if at least one claim with a public status survives. Otherwise it is `in_research`. |
| Origin is always declared | Every imported row is marked `ai_assisted` and `unreviewed`, with the research group and date. |
| Sources merge by address | The same page cited by two researchers becomes one source. A description from a researcher who opened it wins over one who did not. |
| Stable source codes | Each source gets a public code (`KS-SRC-0001` and so on) kept in an append-only file, so codes never change between runs. |
| Unopened sources stay private | A source that nobody opened is stored with `is_public = false` and reliability `unassessed`. |
| Cautious default policy | A source with no stated policy defaults to `lead_only` if it is low-reliability, an encyclopedia or map data, otherwise `cite_and_summarise`. |
| Coordinates | Points outside the Kerala box are dropped and reported. |
| Images | Only Wikimedia Commons files with author, licence and file page are accepted. |
| Names | One primary name per language. A record with no English name or an unknown district is skipped and reported. |
| Duplicates | A second record with the same slug is skipped. A candidate whose name matches a researched site in the same district is not added as a lead. |
| Leads are labelled | A candidate that comes from an unopened search result carries the note "Lead from a search result; the page was not opened." |
| Translations are labelled | Malayalam statements and summaries are stored as machine translations. |
| Staging only | The generated SQL replaces AI-imported content and is written for the staging database. It must never be run against production. |

For round 1 the report lists no downgrades, drops or flags. That means the researchers' own statuses already satisfied the mechanical rules. It does not mean the content is correct.

## 12. Human reviewer checklist

A reviewer works through this list for each site before setting `human_reviewed`, and for each claim before setting `verified`. A reviewer needs to read Malayalam, or to work with someone who does.

**Sources**

1. Open every cited source yourself. Confirm the page exists, is the page described, and belongs to the stated publisher.
2. Confirm each source's reliability tier and category are fair. Downgrade any that turn out to copy a lead source.
3. For every `multi_source` claim, confirm the sources are independent of each other. Two pages of one organisation, or one page copying another, count as one. Downgrade to `single_source` if they are not independent.

**Statements**

4. Read each claim against the cited passage. Confirm the page says what the evidence summary says, with no added detail.
5. Compare every date, year, century, number, measurement and count with the live page, character by character.
6. Compare every quotation with the live page. Delete any quotation that is not exact.
7. Confirm every legend or belief is worded as tradition and carries `traditional_account`.
8. For each disputed claim, confirm both versions are present, fairly worded, and that the conflict note names the other version.
9. Check that nothing reads as a recommendation, an endorsement or a claim about religious merit made by the platform.

**Names and language**

10. Compare every Malayalam-script name with the source, letter by letter. Correct or remove any that were normalised or guessed.
11. Confirm the English primary name is the form the temple or its managing body uses, and move other spellings to alternates.
12. Read every machine translation that will be shown. Either correct it and mark it as a human translation, or leave it labelled as machine translation.

**Identity and location**

13. Confirm district, locality and site type. In particular, confirm that a site typed `kavu` is described as a grove or kavu by a source and is not only named "kavu".
14. Check the coordinates against a map. Set the accuracy level honestly. Remove coordinates that land in the wrong place.
15. Confirm presiding deity, managing body and festivals each rest on a cited source. Remove any that do not.
16. Run the duplicate check and confirm the site is not already present under another name.

**Rights and privacy**

17. Confirm no text is copied from a source beyond a short attributed quotation.
18. Confirm any image has an author, a licence and a file page, and that the licence allows the use.
19. Confirm the record names no living private individual and gives no personal contact details.
20. For a privately owned or family-managed site, confirm authorisation is recorded, or mark the site `restricted`.

**Decision**

21. Record the decision (approved, changes requested or rejected) with notes in `verification_reviews`.
22. Set `verified` only on the individual claims you checked. A site can be `human_reviewed` while some of its claims remain `single_source`.

## 13. Known weaknesses of round 1

These are stated plainly so that nobody mistakes the prototype dataset for finished research.

1. **No human review.** Everything above the line "AI-assisted, unreviewed" is still to be done for all 33 sites.
2. **Dependence on one publisher.** Half of the opened sources (63 of 125) are Kerala Tourism pages. Of the 33 sites, 17 rest on a single publisher: 14 on Kerala Tourism alone and 3 on the Palakkad district website alone. Thirteen sites rest on a single page.
3. **Weak independence in some `multi_source` claims.** No `multi_source` claim rests on one website, but seven claims about Parassinikadavu rest on Kerala Tourism together with Incredible India, which another researcher judged to parallel Kerala Tourism closely and declined to count as independent.
4. **Digest reading.** No page was read raw. All dates, figures, quotations and Malayalam strings need comparison with the live pages.
5. **Thin Malayalam coverage.** Five Malayalam-script names for 33 sites. Malayalam newspapers were mostly unreachable. All translations are machine output.
6. **Approximate coordinates.** All 19 are unchecked figures from one publisher.
7. **No images.**
8. **Missing fields.** 24 of 33 sites have no managing body recorded and 2 have no presiding deity. The 33 sites carry 186 recorded gaps between them.
9. **Uneven coverage.** Four districts have no researched site (Kollam, Pathanamthitta, Kottayam and Idukki), and Thrissur and Kasaragod have one each. This reflects where the hourly page budget ran out, not the importance of those districts.
10. **Unreachable primary sources.** The Malabar Devaswom Board, the State Department of Archaeology, Shodhganga, KCHR and several district websites could not be opened by the tool. No state manual, gazetteer or epigraphic series has been used as evidence yet.
11. **Site typing by name.** Three sites are typed `kavu` on the strength of their names although the sources call them temples.
12. **Candidates from unopened pages.** 12 of the 67 candidates come from search results whose pages were never opened.
13. **Unused sources.** 40 of the 125 opened sources support no statement yet. One opened source returned only a script notice and should not have been counted as opened.

## 14. How to run another round

1. **Decide the scope.** Choose districts and the list sources to work from, using the discovery plan. Give each researcher named leads, and say that the leads are leads, not facts.
2. **Set the budget.** Page fetches are limited to 100 per hour across all researchers working at the same time. Searches are not limited. Give each researcher a fixed share of the 100 and plan about three fetches per site: the Kerala Tourism page, the temple's or Devaswom's own page, and one independent page such as a district website, an archaeology page or an established newspaper. Round 1 researchers who recorded a figure stopped after about 15 to 22 fetches each because the shared limit was reached.
3. **Brief the researchers.** Each researcher reads `research/RESEARCH_BRIEF.md` and then the round 2 notes, which add the hard budget, the digest caveat, the list of hosts that could not be reached, and the list pages worth opening again. The round 2 notes are in `research/notes/ROUND2_NOTES.md`.
4. **One file per researcher.** Each researcher writes only their own file in `research/raw/` and saves after every site, so partial work survives a stopped session.
5. **If the limit is reached.** Save, continue planning with searches, and try again after a few minutes, up to three spaced attempts. Then finish with what was gathered.
6. **Build the import.** Run `python3 scripts/build_research_import.py` from the repository root. Read `research/export/import_report.md` and investigate every line under "Automatic corrections and flags".
7. **Regenerate the registry document.** Run `python3 scripts/build_source_registry_doc.py`.
8. **Rehearse, then load staging.** Run `bash db/dryrun/rehearse_import.sh` on a local database first. Then an authorised operator applies a trial copy to the staging database, which must undo itself and report the expected counts, and after it `db/seed/research_import.sql`. The import is a merge: it never deletes a record or a source and leaves alone anything a person has worked on. Production is not touched.
9. **Check the result.** On staging, confirm that `claim_integrity_issues` returns no rows, run `find_duplicate_candidates`, and compare the counts with the import report.
10. **Queue for review.** New `source_supported` records join the human review queue. Nothing moves further without a reviewer.
