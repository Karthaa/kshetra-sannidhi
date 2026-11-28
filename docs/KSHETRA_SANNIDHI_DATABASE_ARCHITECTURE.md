# Kshetra Sannidhi: Database Architecture

**Status as of 28 November 2026:** schema, security rules, views and reference data are applied to the staging Supabase project (`feolidpwxbxwpckuffuq`, Postgres 17.12) and hold one round of AI-assisted research. The production project has not been touched.

The database is built around one idea: a sacred site is an identity, and everything said about it is a separate claim. Each claim has its own evidence status and is tied to registered sources through evidence rows. A site moves through a pipeline from lead to published record, and the database itself refuses to mark anything verified, reviewed or published without a named person holding the right role. Row level security is enabled on every table, so what a visitor can see is decided here and not in application code. This document is a reference to the schema as written in `db/migrations/`.

## 1. Modelling principle

A conventional directory would store a temple as one row with columns such as "founded" or "history". That design cannot say where a fact came from, cannot hold two accounts that disagree, and cannot tell a legend apart from a dated inscription.

Here the model is:

```
sacred_sites (identity, pipeline stage, sensitivity)
   |-- site_names        every name, per language and script, with its source
   |-- site_locations    recorded positions, each with accuracy and method
   |-- site_deities      links to the deity vocabulary, with the site's own name for the deity
   |-- site_festivals    celebrations at this site, timing as the source states it
   |-- site_texts        short summaries per language
   |-- media_assets      images, only with author, licence and source page
   |-- claims            one statement each, with a status
          |-- claim_evidence      what a registered source says, with a locator
          |-- claim_translations  translations stored beside the original
          |-- claim_relations     conflicts_with, supports, supersedes

sources                  the registry every evidence row points at
```

Three consequences follow. A page can label every statement by how well it is supported. Disagreement is stored, not resolved by whoever typed last. And a reviewer can verify one statement without having to vouch for the whole record.

## 2. Extensions and enumerations

Extensions, all installed in the `extensions` schema: `pg_trgm` (fuzzy name matching), `unaccent`, and `postgis` (positions and distance).

| Enum | Values | Used for |
|---|---|---|
| `record_status` | candidate, in_research, source_supported, human_reviewed, published, archived | Pipeline stage of a site. |
| `claim_status` | verified, multi_source, single_source, traditional_account, community_contributed, unverified, disputed, outdated, rejected | Evidence status of a claim. |
| `sensitivity_level` | public, restricted | Whether a site may ever be shown. |
| `content_origin` | human_research, ai_assisted, community, import | Who or what produced a row. |
| `translation_origin` | original, human_translation, machine_translation, transliteration | How a piece of text in a language came to exist. |
| `review_state` | unreviewed, human_reviewed | Whether a person has checked a row. |
| `name_kind` | primary, alternate, historical, colloquial, transliteration | Role of a name. |
| `location_accuracy` | exact_structure, premises, locality, approximate, unknown | How precise a position is. |
| `staff_role` | contributor, researcher, reviewer, editor, admin | Staff rights, in ascending order. |
| `source_reliability` | high, medium, low, unassessed | How far a source is trusted. |
| `source_use_policy` | cite_and_summarise, lead_only, open_licence_attribution, public_domain, restricted_check_first | How a source's content may be used. |
| `submission_status` | new, triaged, accepted, rejected, spam | Moderation state of a public submission. |
| `review_decision` | approved, changes_requested, rejected | Outcome of a verification review. |
| `moderation_state` | pending, approved, rejected | Moderation state of an image. |

The order of `staff_role` matters. The helper `has_role(min_role)` compares roles with `>=`, so an editor passes every check a researcher or reviewer passes.

## 3. Table reference

There are 30 tables in the `public` schema. Local-language text is stored in `jsonb` columns named `*_local`, keyed by language code, for example `{"ml": "കണ്ണൂർ"}`.

### 3.1 Reference data

| Table | Purpose and notable columns |
|---|---|
| `languages` | Languages the platform stores. `code`, `name_en`, `name_native`, `default_script`, `is_active`. English and Malayalam are active. Sanskrit, Hindi, Tamil, Kannada, Telugu, Marathi, Bengali and Gujarati are present and inactive. |
| `states` | `code` (two letters), `slug`, `name_en`, `name_local`. Holds Kerala. |
| `districts` | `state_id`, `slug`, `name_en`, `name_local`, `sort_order`. Holds the 14 districts of Kerala, ordered south to north. |
| `site_types` | temple, kavu, shrine, cave_temple, temple_complex, family_temple, other, each with a Malayalam label and a description. |
| `claim_types` | location, deity, history, founding, legend, architecture, inscription, festival, ritual, offering, tradition, administration, heritage_status, visitor_info, other. |
| `source_categories` | official_temple, devaswom_board, government, archaeology_heritage, academic, book, local_history, festival_publication, cultural_institution, news_media, encyclopedia, map_data, community. |
| `organizations` | Bodies that manage sites. `slug`, `name_en`, `name_local`, `kind` (devaswom_board, temple_trust, government, private_trust, community, other), `website`. |
| `historical_periods` | Named periods with optional `start_year` and `end_year`. Empty today. Claims can point at a period through `claims.period_id`. |

The Malayalam labels in the reference data were drafted by the build assistant and need review by a Malayalam reader.

### 3.2 People

| Table | Purpose and notable columns |
|---|---|
| `profiles` | One row per signed-in user, created automatically by a trigger on `auth.users`. `display_name`, `role` (default `contributor`), `is_active`. The role decides what a person may edit, review and publish. |

### 3.3 Source registry

| Table | Purpose and notable columns |
|---|---|
| `sources` | Every source that research has seen. `code` (public, format `KS-SRC-NNNN`), `title`, `publisher`, `url`, `bibliographic_reference`, `language_codes`, `category`, `reliability`, `reliability_reason`, `use_policy`, `usage_restrictions`, `coverage`, `accessed_on`, `was_fetched`, `lists_temples`, `temple_list_note`, `research_notes`, `origin`, `is_public`. |

Constraints: a source must have a URL or a bibliographic reference. URLs are unique, ignoring case. `was_fetched` is true only when a researcher actually opened the source. `is_public` controls whether the public may see the row.

### 3.4 Site identity and names

| Table | Purpose and notable columns |
|---|---|
| `sacred_sites` | The identity row. `slug`, `site_type`, `district_id`, `locality`, `locality_local`, `managing_org_id` and its source, `status`, `sensitivity`, `publication_authorization`, `origin`, `origin_detail`, `duplicate_of`, `discovered_in_source_id`, `discovery_note`, `known_gaps`, reviewer and publisher columns. |
| `site_research` | Internal research notes for a site (`research_notes`, `assigned_to`, `last_researched_on`). Kept in its own table so staff-only text is never on the public row. |
| `site_names` | Every name of a site. `language_code`, `script`, `name`, `kind`, `origin`, `review`, `as_found_in_source`, `source_id`. |

Constraints on `sacred_sites`, by name:

| Constraint | Rule |
|---|---|
| `reviewed_needs_reviewer` | Status human_reviewed or published requires `reviewed_by` and `reviewed_at`. |
| `published_needs_publisher` | Status published requires `published_by` and `published_at`. |
| `restricted_never_published` | A restricted site can never have status published. |
| `family_temple_needs_authorization` | A family temple must be restricted, or carry a recorded publication authorisation. |
| `site_not_own_duplicate` | A site cannot be marked a duplicate of itself. |

`known_gaps` is a public list of what research looked for and could not evidence. On `site_names`, a partial unique index allows only one primary name per site and language, and a name cannot repeat for the same site and language.

### 3.5 Locations

| Table | Purpose and notable columns |
|---|---|
| `site_locations` | A recorded position. `lat`, `lng`, generated `geog` (PostGIS geography point), `accuracy`, `method` (stated_in_source, tertiary_reference, field_survey, map_derived, geocoded), `is_primary`, `source_id`, `review`. |

Latitude and longitude are limited to a bounding box around India. A site may have several positions with different provenance, and at most one is primary. The research importer applies a tighter Kerala bounding box before it writes a position.

### 3.6 Deities, festivals and practices

| Table | Purpose and notable columns |
|---|---|
| `deities` | Shared vocabulary. `slug`, `name_en`, `name_local`, `alt_names`, `parent_deity_id`, `review`. |
| `site_deities` | Links a site to a deity with a `role` (presiding or subsidiary), the site's own name for the deity (`local_name`, `local_name_local`), a `source_id` and a note. |
| `festivals` | Shared vocabulary of general festivals and observances. Empty today. |
| `site_festivals` | A celebration at one site. `name_en`, `name_local`, `timing_text` (as the source states it), optional `ml_month` (1 is Chingam, 12 is Karkidakam), optional links to a general festival, a source and a claim. |
| `practices` | Shared vocabulary of rituals, offerings, observances, traditions and ritual art forms. Empty today. |
| `site_practices` | Links a site to a practice, with a note and an optional claim. Empty today. |

### 3.7 Claims and evidence

| Table | Purpose and notable columns |
|---|---|
| `claims` | One statement about a site in its language of composition. `site_id`, `claim_type`, `statement` (10 to 2000 characters), `language_code`, `status`, `conflict_note`, `origin`, `origin_detail`, `period_id`, `sort_order`, `review`, `reviewed_by`, `reviewed_at`, `verified_at`, `superseded_by`. |
| `claim_evidence` | What one source says about one claim. `claim_id`, `source_id`, `locator` (where in the source), `summary` (in our own words), `supports` (false records a contradicting source), optional `quote` (at most 400 characters) with `quote_language`, `accessed_on`. |
| `claim_relations` | Typed links between claims: conflicts_with, supports, supersedes. Empty today. Conflicts are currently recorded through the `disputed` status and `conflict_note`. |
| `claim_translations` | A translation of a claim into another language. `statement`, `origin` (human_translation or machine_translation only), `review`, `translated_by`. One row per claim and language. |
| `site_texts` | A short summary of a site per language. `body`, `text_origin`, `content_origin`, `review`. |

The constraint `verified_needs_human_reviewer` on `claims` says that status verified requires `reviewed_by`, `verified_at` and `review = 'human_reviewed'`. Evidence rows are unique per claim, source and locator. A source cannot be deleted while evidence points at it.

### 3.8 Media

| Table | Purpose and notable columns |
|---|---|
| `media_assets` | Images. `url` (https only), `source_page_url`, `author`, `licence`, `licence_url`, `alt_text`, `is_primary`, `moderation`, `storage_path`. |

Author, licence and source page are all required. An image without a recorded licence cannot be stored. No images are in the database today.

### 3.9 Submissions, reviews, audit and settings

| Table | Purpose and notable columns |
|---|---|
| `submissions` | Public corrections and contributions. `kind`, optional `site_id` and `claim_id`, `subject`, `message` (10 to 5000 characters), `evidence_url`, `evidence_note`, `language_code`, `submitter_name`, `submitter_email`, `submitted_by`, `status`, `moderator_note`, `handled_by`, `handled_at`. Since `0005`: `topic` (the guided path chosen on the form), `rights_confirmed` (required for a photograph) and `reference` (a number such as KS-85499-D0E32, unique, set by the database, shown to the sender). A submission never changes a record directly. |
| `verification_reviews` | A reviewer's recorded decision on a site or a claim. `reviewer_id`, `decision`, `from_status`, `to_status`, `notes`. Rows can be inserted and read, and no role is granted update or delete. |
| `audit_log` | History of changes. `table_name`, `row_pk`, `action`, `old_data`, `new_data`, `actor`, `db_role`, `at`. |
| `app_settings` | Key and JSON value pairs, each with an `is_public` flag. Holds `public_min_record_status` and `environment`. |

## 4. The record pipeline and the rules the database enforces

### 4.1 Site stages

| Stage | Meaning | Who may set it |
|---|---|---|
| candidate | A name seen in a list or a search. A lead only. | Researcher or above. |
| in_research | Being researched. | Researcher or above. |
| source_supported | Has at least one statement supported by an accountable source. Not reviewed by a person. | Researcher or above. |
| human_reviewed | A reviewer has checked the record against its sources. | Reviewer or above. The trigger stamps `reviewed_by` and `reviewed_at`. |
| published | Approved for the public site. | Editor or above. The trigger stamps `published_by` and `published_at`. |
| archived | Withdrawn. | Researcher or above for unpublished records. Editor for published ones. |

### 4.2 Claim statuses

| Status | Meaning | Public |
|---|---|---|
| verified | A human reviewer has checked it against the sources. | Yes |
| multi_source | Stated by two or more independent accountable sources. | Yes |
| single_source | Stated by one accountable source. | Yes |
| traditional_account | A legend, belief or origin story, recorded as told. | Yes |
| disputed | Accountable sources disagree. Both accounts are kept. | Yes |
| outdated | Was true and has been superseded. | Yes |
| community_contributed | Offered by a contributor, awaiting evidence review. | No |
| unverified | A lead without accountable support. | No |
| rejected | Checked and found wrong. | No |

### 4.3 Enforcement

Rules are enforced at three levels, so that no single mistake can publish unreviewed content.

1. **Table constraints** (section 3.4 and 3.7). These apply to every session, including a privileged one in the SQL editor. Even a database owner cannot store a verified claim or a published site without naming the reviewer or publisher.
2. **Guard triggers.** `guard_site_status` runs before insert or update on `sacred_sites`. For a signed-in user it blocks publishing unless the user is an editor, blocks marking human_reviewed unless the user is a reviewer, blocks any change to a published site by a non-editor, and stamps the reviewer and publisher columns from the session so they cannot be spoofed. `guard_claim_status` runs before insert or update on `claims`, blocks status verified unless the user is a reviewer, and stamps `reviewed_by`, `reviewed_at`, `verified_at` and `review`. Both triggers step aside when there is no signed-in user, which is the case for a privileged database session. In that case the table constraints still apply.
3. **Row level security policies** decide who may read or write each row at all (section 6).

The research importer adds a fourth, mechanical check before data reaches the database (section 9).

### 4.4 Preview mode

What the public may read is controlled by one setting, `app_settings.public_min_record_status`.

- The default, set by the reference-data migration, is `"published"`. A fresh database and production show only published, public-sensitivity sites.
- `db/seed/staging_settings.sql` sets it to `"source_supported"` on staging. The helper `preview_mode()` then returns true, and the public may also read source_supported and human_reviewed sites, and images that are still pending moderation. The same file sets `environment` to `"staging"`.
- Preview mode never exposes candidates, records in research, archived records, restricted sites, or claims with a non-public status.

The staging seed must never be run against production. The web application reads the same setting to show its research-preview banner and to mark every page as not indexable.

## 5. Views and functions

| Object | Kind | Callable by | Purpose |
|---|---|---|---|
| `site_cards` | View, security invoker | anon, authenticated | One row per visible site with what a listing card needs: primary English and Malayalam names, district, managing body, presiding deity, primary position, primary image, summaries, and counts of claims and distinct sources. |
| `search_sites(q, p_district, p_type, p_deity, p_limit, p_offset)` | Function, security invoker | anon, authenticated | Search and filter over `site_cards`. Limit is clamped to 1 to 200. |
| `deity_facets` | View, security invoker | anon, authenticated | Presiding deities with a count of visible sites. |
| `district_facets` | View, security invoker | anon, authenticated | Districts with a count of visible sites. |
| `research_coverage()` | Function, security definer | anon, authenticated | Counts per district and pipeline stage, including stages the public cannot read. Returns numbers only, never names or identifiers of unpublished records. Archived sites and sites marked as duplicates are left out. |
| `find_duplicate_candidates(p_min_similarity, p_max_distance_m)` | Function, security invoker | authenticated only | Pairs of sites that may be the same place (section 8). |
| `site_quality` | View, security invoker | authenticated | Per site: which basics are missing (Malayalam name, English name, location, presiding deity, festival, managing body, image, summary) and how many claims are unreviewed. Feeds research queues. |
| `claim_integrity_issues` | View, security invoker | authenticated | Claims whose status is not backed by their evidence rows, for example a multi_source claim with fewer than two accountable sources. Should always be empty. |

Views use `security_invoker = true`, so the caller's row level security applies inside them. `research_coverage()` is the one deliberate exception. It runs with the owner's rights so that honest coverage numbers can be published, and it is written to return aggregates only.

Helper functions used by the policies: `has_role`, `is_staff`, `preview_mode`, `site_is_public`, `claim_status_is_public`, `can_edit_site`, `can_edit_claim`. Trigger functions: `set_updated_at`, `handle_new_user`, `guard_site_status`, `guard_claim_status`, `audit_row`. Every function sets an empty `search_path` and refers to objects by schema-qualified name.

## 6. Row level security in brief

Row level security is enabled on all 30 tables. The security migration first revokes every privilege from the `anon` and `authenticated` roles, then grants back only what each policy needs. The detailed matrix of who may do what is in the security plan. In outline:

- The public reads reference data, public sources, visible sites and their child rows, claims with a public status on visible sites, and the evidence and translations of those claims.
- The public writes exactly one thing: a new row in `submissions`. The form does it through the function `submit_contribution`, which returns the reference number. A plain insert is still allowed, limited to twelve named columns. Both pass through the `guard_submission` trigger, which sets the reference and applies the limits in `app_settings.submission_limits`.
- Staff rights come from `profiles.role` and are checked in the database.
- Children are visible exactly when their parent is. The policies on names, locations, deities, festivals, practices and texts test for the existence of the parent site, and that test is itself subject to the site policy.

## 7. Indexes and search

| Index | Purpose |
|---|---|
| `site_names_trgm` (GIN, `lower(name)` with `gin_trgm_ops`) | Fuzzy and substring name search, duplicate detection. |
| `site_names_one_primary` (unique, partial) | One primary name per site and language. |
| `site_locations_geog_idx` (GiST) | Distance queries. |
| `site_locations_one_primary`, `media_assets_one_primary` (unique, partial) | One primary position and one primary image per site. |
| `sources_url_unique` (unique on `lower(url)`) | A source URL is registered once. |
| `claim_evidence_unique` | One evidence row per claim, source and locator. |
| Plain indexes on district, status, type, site, claim, source and submission status columns | Filters and joins. |

Search is described in the architecture document. It matches names in any stored language, so a query in Malayalam script finds a record only if that record has a Malayalam name or matches the Malayalam labels of its district or deity.

## 8. Multilingual storage and duplicate detection

**Multilingual text.** There are three patterns, chosen by how much provenance the text needs.

| Pattern | Used for | Why |
|---|---|---|
| A row per language with source, script, origin and review state | `site_names`, `claim_translations`, `site_texts` | These are content. Each form needs to say where it came from and whether a person checked it. |
| A `jsonb` map keyed by language code | `name_local`, `locality_local`, `local_name_local` on vocabulary and link tables | These are labels. A full row per language would add joins without adding trust. |
| The original language on the row itself | `claims.statement` with `claims.language_code` | The original is never replaced. Translations sit beside it. |

A Malayalam name is stored only when it was seen in Malayalam script in a source, with `as_found_in_source = true`. The system does not generate transliterations.

**Duplicates.** `find_duplicate_candidates` returns pairs of sites that have similar names in the same district (trigram similarity at or above a threshold, default 0.55) or recorded positions within a distance (default 200 metres). It only suggests. A person decides, and records the decision by setting `duplicate_of` on the redundant row, which also removes that row from coverage counts. The importer separately drops a candidate lead whose name matches a researched site in the same district.

## 9. How the research import maps to tables

`scripts/build_research_import.py` reads the research files of three rounds and writes `db/seed/research_import.sql`: `research/raw/*.json` (the first round), `research/leads-round/out/group_*.json` (the second round, which looked again at the 97 leads) and `research/media-round/out/*.json` (the media round, which went back over the 54 first-round records and collected outside resources). The table below describes the first round's files; the two later rounds use the same shapes, and what they add is listed after it.

| Raw JSON | Table | Notes |
|---|---|---|
| `sources[]` | `sources` | Merged across files by URL. Each gets a stable code from `research/source_codes.json`. `is_public` is set equal to `was_fetched`, so a source that was only seen in a search result stays private. |
| `sites[]` | `sacred_sites` | Status is source_supported if at least one publishable claim survives the checks, otherwise in_research. `missing` becomes `known_gaps`. |
| `sites[].research_notes` | `site_research` | Staff-only. |
| `sites[].names[]` | `site_names` | One primary per language. A record without an English name is skipped. |
| `sites[].location` | `site_locations` | Dropped if outside a Kerala bounding box. |
| `sites[].deities[]` | `deities`, `site_deities` | Names are mapped to a small canonical vocabulary. A named form keeps its own name as the site's local name. |
| `sites[].festivals[]` | `site_festivals` | Timing text is kept as written. |
| `sites[].claims[]` | `claims`, `claim_evidence`, `claim_translations` | See the checks below. Malayalam statements become machine translations. |
| `sites[].summary_en`, `summary_ml` | `site_texts` | The Malayalam summary is marked machine_translation. |
| `sites[].image` | `media_assets` | Accepted only from Wikimedia Commons with author and licence. |
| `sites[].managing_body` | `organizations` | Created on first mention. |
| `candidates[]` | `sacred_sites` with status candidate, plus a primary name | Leads only. Never public. |

What the later rounds add:

| Research file | Table | Notes |
|---|---|---|
| Second round, `sites[]` with a `lead_slug` | `sacred_sites` and its child tables | The lead keeps its row and its id and becomes a record under the researcher's name for it. The form of the name the first round listed is kept in the staff notes. |
| Second round, `leads_not_promoted[]` | `site_research` | The lead stays a candidate. What was tried and why it was not made into a record go into its staff notes. |
| Media round, `site_findings[].new_claims[]` | `claims`, `claim_evidence`, `claim_translations` | New statements on first-round records, through the same checks. |
| Media round, `added_evidence[]` | `claim_evidence` | More support for a first-round statement. Each reference such as `C03` is checked against `research/media-round/round1_claim_refs.json`, and the build stops if it no longer points at the same statement. Two independent accountable publishers lift single_source to multi_source. |
| Media round, `resources[]` | `external_resources`, `resource_notes`, `site_resources` | Videos, photographs, articles and official pages. Always `review_state = 'pending'`. A resource the researcher flagged arrives `restricted` with the reason in `resource_notes.sensitivity_note`. Never linked to a statement as evidence. |
| Media round, `gaps_remaining[]` | `sacred_sites.known_gaps` | The public list of what is not yet documented, rebuilt from the researcher's list and the earlier gaps that were neither answered nor listed again. |

Checks the importer applies whatever the researcher wrote:

- A claim that arrives with any status outside multi_source, single_source, traditional_account, disputed or unverified is stored as unverified. In particular, nothing can arrive as verified.
- Evidence that cites a source nobody opened is dropped.
- multi_source needs two accountable sources and single_source needs one. Otherwise the claim is downgraded. An accountable source is one that was opened, has high or medium reliability, and is not lead-only.
- Every row is written with `origin = 'ai_assisted'` and stays `review = 'unreviewed'`.

Identifiers are UUIDv5 values derived from stable keys (a fixed namespace plus the slug or URL), so rebuilding the import produces the same ids.

**The import is a merge, not a replacement** (since 28 November 2026). The generated file has two parts. The first loads what the research files say into temporary tables. The second, `scripts/research_import_merge.sql`, changes the database only where it differs:

- It never deletes a record or a source. A source already stored under the same address is reused, whoever registered it.
- It leaves alone every record a signed-in person has reviewed, published or changed (worked out from the record's status, its reviewer columns, `verification_reviews`, verified statements, and change-log rows that carry an actor), and it lists those records in its summary.
- It replaces a record's staff notes only when the stored text is one the import itself wrote (fingerprints are kept in `research/import_state.json`).
- Outside resources are only ever added as pending. One an editor has approved, rejected, held or removed is not changed or added again, and a link an editor removed is not put back.
- It ends with its own checks (no count falls, nothing import-made is verified, every new resource is pending, the statements equal the files) and writes a summary to `app_settings.last_research_import`, which is not public.
- A second run with the same files changes nothing and writes no change-log rows.

A few decisions are made by a person and written into the importer as short tables, each with its reason: records and statements held for an editor (`HOLD`, `HOLD_CLAIMS`), the reader's wording of five "sources differ" notes (`PUBLIC_NOTES`), one accepted correction (`CORRECTIONS`), four map positions taken from statements (`POSITION_FROM_STATEMENT`), edits to the public lists of gaps (`GAP_EDITS`) and one misspelt managing body (`ORG_SPELLING`). The build stops if an entry no longer matches the research files.

`db/dryrun/rehearse_import.sh` rehearses an import on a throwaway local database before it goes anywhere near staging: the first round alone must change nothing, the preview must undo itself, a second run must change nothing, and the work of a pretend editor must be left alone.

## 10. Migration order and applying to a fresh project

| Order | File | Contents |
|---|---|---|
| 1 | `db/migrations/0001_foundation.sql` | Extensions, enums, tables, constraints, indexes, `updated_at` triggers. |
| 2 | `db/migrations/0002_security.sql` | Helper functions, new-user trigger, guard triggers, audit triggers, row level security, policies and grants. |
| 3 | `db/migrations/0003_views_and_functions.sql` | Views, search, coverage, duplicate finder, quality views. |
| 4 | `db/migrations/0004_reference_data.sql` | Languages, Kerala and its districts, site types, claim types, source categories, default settings. Safe to run in every environment. |
| 5 | `db/migrations/0005_contributions.sql` | Submission reference numbers, guided paths, the rights statement, the queue limit, the public form function, and the audit change that leaves out a sender's name and email. Safe to run again. |
| Staging only | `db/seed/staging_settings.sql` | Preview mode on, environment name set to staging. |
| Staging only | `db/seed/research_import.sql` | Generated research content. |

To apply to a fresh Supabase project, run files 1 to 5 in order as the project owner, for example in the SQL editor or with `psql`. The files are plain SQL, schema-qualified, and assume the standard Supabase roles `anon` and `authenticated` and the `auth.users` table. The foundation and security files are not written to be re-run on a database that already has the schema. The reference-data file is idempotent. There is no migration-tracking table yet, so which files have been applied to which project is recorded only in the sprint documents. Adopting the Supabase CLI migration format would fix that and is a recommended next step.

## 11. What is not built yet

- **Storage buckets.** Images are referenced by URL. `media_assets.storage_path` exists for a future bucket, and no bucket or storage policy has been created.
- **Sign-in flows and role assignment.** Profiles are created automatically, and every new user is a contributor with no staff rights. There is no interface for an admin to assign roles. Today a role change would be a manual update by a project owner.
- **Editorial interface.** Reviewing, verifying and publishing have database support and no screens.
- **Scheduled jobs.** Nothing runs on a schedule: no integrity check alerts, no stale-record reports, no audit log pruning.
- **Backups policy.** Nothing has been configured or tested beyond whatever the Supabase plan provides by default. A restore has not been tested.
- **Migration tracking**, as noted above.
- **Vocabulary content.** `festivals`, `practices`, `historical_periods`, `claim_relations` and `site_practices` have no rows. `site_festivals.ml_month` is not filled by the importer, and the festivals page currently groups by reading the timing text.
- **Full-text search over statements.** Search covers names, places and deities, not the text of claims.

## 12. Current staging contents

Last verified by the sprint lead at about 08:00 UTC on 28 November 2026, by a query in the staging SQL editor after the most recent import. These numbers will change after later research rounds.

| Measure | Value |
|---|---|
| Sites at source_supported | 33 |
| Sites at candidate (leads) | 67 |
| Sites at human_reviewed or published | 0 |
| Claims | 269 |
| of which multi_source | 62 |
| of which single_source | 159 |
| of which traditional_account | 36 |
| of which disputed | 11 |
| of which unverified | 1 |
| of which verified | 0 |
| Evidence rows | 459 |
| Sources | 162 |
| of which public (opened by a researcher) | 125 |
| Rows in `claim_integrity_issues` | 0 |
| Pairs from `find_duplicate_candidates(0.6, 300)` | 0 |
| Public tables without row level security | 0 |

From the import report for the same data: 10 of 14 districts have at least one researched site, Kollam, Pathanamthitta, Kottayam and Idukki have none, 5 sites have a Malayalam name seen in a source, 19 have coordinates, and none has a licensed image. Every one of these records is AI-assisted and unreviewed. No statement in the database has been verified by a person.

One object exists on staging that is not in the migrations: a temporary deploy inbox (`public._deploy_inbox` and `public._deploy_apply`) used to move large SQL files during the sprint. It is described in the security plan and is to be dropped at sprint close.
