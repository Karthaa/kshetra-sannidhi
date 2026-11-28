# Kshetra Sannidhi: Security Plan

**Status as of 28 November 2026:** the access rules described here are applied to the staging database and the anonymous-visitor rules were tested against it. Staff-role rules are written and applied but have not been exercised by tests. The product is a prototype on staging. It is not ready for a public launch, and section 13 lists what must happen first.

This document says what the platform protects, who it protects it from, what is already enforced, what was actually tested, and what is still missing. The central control is in the database: row level security is on for every table, every privilege is revoked from the public roles and then granted back one by one, and the rules that keep unreviewed material from being presented as verified are written as database constraints and triggers. The web application holds only a publishable key and has no privileged path into the data. Three things need the founder's attention before the sprint is closed or the product goes further: a temporary deploy helper on staging that must be removed, open email sign-up on staging, and the unchecked settings of the production project.

Throughout, "verified" means a test or query was run and its result is recorded in the sprint notes. "By design" means the rule is in the migration files and applied to staging, without a test of its own.

## 1. What is being protected

| Asset | Why it matters |
|---|---|
| Integrity of the record | The platform's value is that a reader can trust the label on each statement. A statement wrongly shown as verified, or a record changed without trace, damages that more than any outage would. |
| The review boundary | Research assisted by AI must not be able to certify or publish its own output. |
| Private information | Contact details of people who send corrections, internal research notes, sources that were never opened, and sites marked restricted (for example family shrines without permission to publish). |
| Credentials | Database owner access, service keys and account sign-ins. None of these are held by the application or the repository. |
| Production | The production project must stay isolated from staging work. |
| Availability | Less critical at prototype stage, and becomes important at launch. |

## 2. Threat model in plain terms

| Who or what | What they might do | Control today | State |
|---|---|---|---|
| An anonymous visitor or script with the publishable key | Read unpublished leads, private notes or contact details. Change or delete records. Mark a statement verified. | Row level security and grants. The public roles can read only publishable rows and can insert only into `submissions`. | Verified for the anonymous role (section 4). |
| A spammer or bot | Flood the contribute form or post directly to the submissions endpoint. | Honeypot field and input checks in the form. Length and format checks in the database. A site-wide limit in the database on how fast the queue can fill, and a limit per email address (migration `0005`). | Partial. The limit is site-wide, so a flood can close the form to everyone for up to an hour. There is no per-visitor limit and no CAPTCHA (section 8). |
| A person who signs up for an account | Gain staff rights by signing up. | New accounts get the `contributor` role, which has no staff rights. Only an admin can change a role. | By design. Not tested with a signed-in account. |
| A staff member acting beyond their role, or a stolen staff account | Publish without review, verify their own research, edit published records, erase traces. | Role checks in policies and guard triggers. Reviewer and publisher are stamped from the session. Audit log that staff cannot write to. | By design. Not tested with signed-in accounts. No multi-factor sign-in is required yet. |
| The AI research process | Produce confident text that reaches the public as fact. | The importer cannot emit verified claims, downgrades unsupported ones, and marks everything AI-assisted and unreviewed. The database requires a human reviewer for verified claims and for reviewed or published sites. Preview pages are labelled and not indexable. | Importer rules by design. Zero verified claims and zero published sites confirmed on staging by query. |
| A project owner making a mistake | Run the staging preview seed on production. Paste a secret into a file. | The seed file is marked staging only. Production defaults to published-only. No secret has been requested or stored. | Procedural. Depends on care and on the checklist in section 13. |
| A compromised software dependency | Run hostile code in the build or on the server. | A lockfile. | Weak. No automated dependency audit yet. |
| A third-party service | Learn visitor addresses or go down. | The map page loads tiles from OpenStreetMap, which therefore sees the visitor's IP address. Fonts are served from the site itself after the build. | Accepted for the prototype. To be decided before launch. |

Not addressed at this stage: large denial-of-service attacks, compromise of the hosting or database provider, and a malicious person with owner access to the database. An owner can bypass every rule below, so owner access must stay limited to the founder.

## 3. The access boundary

All access from the web application and from any member of the public goes through the Supabase data API as one of two database roles: `anon` (not signed in) or `authenticated` (signed in). The boundary is built in `db/migrations/0002_security.sql` in four layers.

1. **Row level security on every table.** All 30 tables created by the migrations have it enabled. The lead's check on staging at about 08:00 UTC on 28 November 2026 found no table in the public schema without it.
2. **Revoke everything, then grant.** The migration revokes all privileges on every table from `anon` and `authenticated`, then grants only the operations each policy is meant to allow. A policy without a matching grant does nothing, and a grant without a policy returns no rows, so both must agree before any access exists.
3. **Views run with the caller's rights.** `site_cards`, `deity_facets`, `district_facets`, `site_quality` and `claim_integrity_issues` are created with `security_invoker = true`, so a view can never show a row the caller could not read from the tables. The one function that deliberately runs with the owner's rights for public callers is `research_coverage()`, which returns counts per district and nothing that identifies an unpublished record.
4. **Helper functions.** The policies call `has_role`, `is_staff`, `preview_mode`, `site_is_public`, `claim_status_is_public`, `can_edit_site` and `can_edit_claim`. Those that must read `profiles` or `app_settings` run with the owner's rights, set an empty `search_path`, and return a single true or false about the caller. Execute rights on the trigger functions (`handle_new_user`, `audit_row`, `guard_site_status`, `guard_claim_status`, `set_updated_at`) are revoked from all public roles.

One point is by reading only, not by test: the helper functions themselves remain callable through the API by anyone, because the migration does not revoke execute on them. They reveal nothing beyond a yes or no about the caller's own rights or the public preview setting. Revoking execute from `anon` on the role helpers would be tidier and should be tested first, because policies evaluated for `anon` call them.

## 4. What an anonymous visitor can and cannot do

The file `apps/web/tests/rls.test.mjs` talks to the database exactly as a visitor would, with the publishable key and no sign-in. It was run against staging at about 08:04 UTC on 28 November 2026. Result: 13 passed, 1 skipped, 0 failed. The skipped test is the one that would store a row.

| Test | What it showed |
|---|---|
| Reference data is readable | The 14 districts are returned. |
| Visitors see records, and none below the public stage | Every site returned is at an allowed stage for the current setting and has public sensitivity. |
| Leads and records in research are invisible | Queries for candidate, in_research and archived sites return nothing. |
| Only publishable statements are visible | Queries for unverified, rejected and community_contributed claims return nothing. Any verified claim would have to name a reviewer. |
| Every visible statement has evidence from a visible source | No visible claim is without an evidence row that links to a readable source. |
| Sources that were never opened stay private | A query for non-public sources returns nothing. |
| Staff-only tables cannot be read | `audit_log`, `site_research`, `submissions`, `profiles`, `verification_reviews` and `_deploy_inbox` return an error or no rows. |
| Visitors cannot create, change or delete records | Inserts into `sacred_sites`, `claims` and `sources` are refused. An update and a delete on an existing site change nothing, confirmed by reading the row again. |
| Visitors cannot promote a statement to verified | An update to status verified changes nothing, confirmed by reading the row again. |
| Privileged functions are not callable | `_deploy_apply` and `find_duplicate_candidates` are refused. See the note on `has_role` below. |
| A submission cannot arrive pre-approved | Inserts that set `status`, `moderator_note`, `handled_by` or `submitted_by` are refused, and a message under 10 characters is rejected. |
| A well-formed submission is accepted | Skipped. It runs only when `KS_TEST_WRITE=1` is set, because it stores a marked row. |
| Search works in English and in Malayalam script | Both return results, and a nonsense query returns none. |
| Coverage reports counts without exposing leads | 14 rows, with no site names or slugs in the output. |

Limits of this evidence, stated so nobody reads more into it than is there:

- The tests cover the anonymous role only. Nothing was tested as a signed-in contributor, researcher, reviewer, editor or admin, because no test accounts exist.
- The staff-only table test accepts an empty answer as a pass. For tables that may hold no rows on staging (`submissions`, `profiles`, `verification_reviews`), an empty answer does not by itself prove the rule.
- The `has_role` case in the privileged-functions test was corrected during the sprint. It first sent an argument named `p_role` while the function's parameter is `min_role`, so the API answered that no such function existed and the case passed without exercising the function. It now sends `min_role` and expects `false` for an anonymous visitor. The corrected suite was re-run against staging at about 08:22 UTC on 28 November 2026: 13 passed, 1 skipped.
- Staging has no restricted site and no family temple, so the rules for those were not exercised with real rows.
- No automated test stores a real submission by default, and the browser tests only check that an empty message is rejected. Unless the sprint status records a manual check, treat the successful submission path as untested end to end.

## 5. Staff roles

Roles are stored in `profiles.role` and are ordered: contributor, researcher, reviewer, editor, admin. Each role includes the rights of the ones before it. A profile with `is_active = false` passes no role check. Everything in this section is by design and untested.

| Role | May do | May not do |
|---|---|---|
| contributor | Everything a visitor can. Read their own profile and their own submissions. This is the default for every new account. | Anything that staff can. |
| researcher | Read all sites including leads and restricted ones, all claims, private sources, research notes, staff profiles and review records. Create sites. Add and edit names, locations, deities, festivals, texts, images, claims, evidence and translations on records that are not published. Register sources and add vocabulary entries. | Mark a claim verified. Mark a site human_reviewed or published. Change a published record. Read submissions sent by others. |
| reviewer | Mark a claim verified. Mark a site human_reviewed. Record a verification review under their own name. Read and moderate public submissions, including contact details. | Publish. Change a published record. |
| editor | Publish and unpublish. Edit published records. Add and edit entries in the fixed vocabularies (languages, states, districts, site types, claim types, source categories). Delete sources and entries in the other vocabularies (organisations, periods, deities, festivals, practices). Read the audit log. | Delete a site. Delete a fixed vocabulary entry. Change roles or settings. |
| admin | Delete sites, submissions and fixed vocabulary entries. Change a person's role or deactivate them. Change settings, including preview mode. | Write to or erase the audit log through the API. |

Two properties are worth stating separately. First, the reviewer and publisher recorded on a row are taken from the signed-in session by the guard triggers, so a user cannot name someone else as the reviewer. Second, nothing yet stops the same person from researching a record and then reviewing it, if they hold the reviewer role. Whether the platform needs a rule that the reviewer must differ from the author is an open decision for the founder.

There is no screen for assigning roles. Today a role change is a manual update by a project owner, and the audit trigger on `profiles` records it.

## 6. Audit logging

The trigger function `audit_row` writes one row to `audit_log` for every insert, update and delete on these tables: `sacred_sites`, `site_names`, `site_locations`, `site_deities`, `site_festivals`, `site_practices`, `site_texts`, `media_assets`, `claims`, `claim_evidence`, `claim_translations`, `claim_relations`, `sources`, `profiles` and `app_settings`. On `submissions` it records updates and deletes only, so that incoming spam does not fill the log. Each row holds the table, the row's key, the action, the data before and after, the signed-in user if any, the database role, and the time.

No API role is granted insert, update or delete on `audit_log`. Editors and admins can read it. The anonymous test confirmed that a visitor cannot.

Known gaps:

- `site_research`, `verification_reviews` and the vocabulary tables are not audited. `verification_reviews` is itself an append-only record, since no role is granted update or delete on it.
- Changes made in a privileged session, such as the SQL editor, are recorded with no user. The research import runs this way. Since it became a merge on 28 November 2026 it writes rows only for what it actually changes (2,672 for the import of that day, none for a repeat run), and it treats a change-log row that does carry a user as a sign that a person has worked on the record, which it then leaves alone.
- A database owner can alter or delete audit rows. The log protects against API users, not against the owner.
- When a submission is updated or deleted, its previous contents are copied into the audit log, without the sender's name and email address. Migration `0005` removed those two fields from the copy and from the log rows that already held them. The message text is still copied, and a sender may have put personal details in it.
- There is no retention rule and no review routine for the log.

## 7. Secrets handling

The rule for this project is that no secret is ever requested from the founder, pasted into a conversation, or written to a file. That rule was kept during the sprint.

| Item | State |
|---|---|
| Keys used by the application, the tests and the scripts | Only the Supabase publishable key, which is designed to be shipped to browsers. The database rules above are what make that safe. |
| Service-role key, database password, access tokens for GitHub, Supabase or Cloudflare | Not requested, not stored, not used. |
| Environment variable names | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` for the web application. `KS_STAGING_URL` and `KS_STAGING_PUBLISHABLE_KEY` as alternatives for the inbox script. `KS_TEST_WRITE` to enable the one writing test. |
| Local environment file | `apps/web/.env.local` exists in the cloud workspace and holds the staging address and publishable key. A pattern scan of that file found no secret-key, service-role, password or GitHub token strings. |
| Git ignore rules | `apps/web/.gitignore` ignores every `.env*` file except `.env.example`, which holds placeholders only. A `.gitignore` at the repository root also ignores `.env` and `.env.*` (except `.env.example`) anywhere in the repository. |
| Guard in code | `publicClient()` in `apps/web/src/lib/supabase.ts` refuses to start if the key looks like a secret or service-role key. `scripts/staging_inbox_post.py` and `tests/rls.test.mjs` make the same check. |
| Documents and logs | Key values are not written in any document. The form's error logging prints a database error code and message and no submitted content. |

Changes that needed owner rights on staging (applying migrations, running imports) were made in the Supabase SQL editor inside the founder's own signed-in browser session. No credential left that session.

When hosting is set up, the same three public variables go into the host's environment settings, with separate values for staging and production. If a server-side secret is ever needed, for example for a CAPTCHA check, it must live only in the host's secret store, must not have the `NEXT_PUBLIC_` prefix, and must never be given to `publicClient()`.

## 8. The temporary deploy inbox on staging

**This must be removed at the end of the sprint. It is still present at the time of writing; the lead removes it at sprint close and records that in the sprint status.**

**What it is.** Two objects that exist only on the staging database and are not part of the migrations:

- `public._deploy_inbox`, a table with columns `id`, `label`, `sql_text`, `created_at` and `applied_at`. Row level security is enabled. The `anon` role may insert the `label` and `sql_text` columns and may not read, update or delete.
- `public._deploy_apply(p_label, p_sha256)`, a function that finds the newest unapplied inbox row with that label whose text has exactly that SHA-256 hash, and executes it. Execute is revoked from `public`, `anon` and `authenticated`, so only a project owner in the SQL editor can call it.

**Why it exists.** The workspace has no database password, service key or command-line token, by the rule in section 7. The only way to run SQL on staging was the dashboard's SQL editor in the founder's signed-in session, and entering files of several thousand lines there through browser automation was slow and unreliable. The inbox let `scripts/staging_inbox_post.py` upload a file's text with the publishable key, after which a single short statement in the SQL editor applied it.

**Why it is hash-pinned.** Anyone holding the publishable key can insert a row. If the apply function ran whatever was newest under a label, a stranger could get their own SQL executed with owner rights. Instead the script prints the hash of the exact file it sent, and the apply call names that hash. Text that differs by one character does not match and is not run. Storing a row never executes anything.

**Residual risk while it exists.**

- Anyone with the publishable key can insert junk rows and use up database space. They cannot read what others stored.
- The apply function runs arbitrary SQL as the owner. Its safety depends on the owner only ever running an apply statement whose hash came from the script's own output for a file they intended to apply.
- The definitions were created by hand and are not in the repository, so they cannot be reviewed from the code. The description above comes from the lead's notes.
- The anonymous tests confirmed that a visitor cannot read the inbox and cannot call the apply function.

**Removal.** Run this in the staging SQL editor:

```sql
drop function public._deploy_apply(text, text);
drop table public._deploy_inbox;
```

Afterwards, a query for objects whose names begin with `_deploy` in the `public` schema should return nothing, and `scripts/staging_inbox_post.py` should be deleted or marked as no longer usable. The two staging-only entries in `rls.test.mjs` that mention the inbox will keep passing, because a missing object is also a refusal. This mechanism must never be created on production. The proper replacement is a migration tool with credentials held in a secret store, as recommended in the database document.

## 9. The contribute form

The form is the only place where the public writes to the database.

| Control | Where | State |
|---|---|---|
| The form posts to a server action, not straight to the database from the page | `apps/web/src/app/[lang]/contribute/actions.ts` | Read in code. |
| Honeypot: a hidden field named `website`. If it is filled, the action reports success and stores nothing. | Same file | Read in code. Not tested by an automated test. |
| Input checks: message of at least 10 characters, evidence link must start with `http://` or `https://`, email must look like an address, every field trimmed and cut to a maximum length, kind and language limited to known values, site id must be a UUID | Same file | The empty-message case is covered by a browser test. |
| The insert runs as the public role with the publishable key | `publicClient()` | Read in code. |
| Column-level grant: the public may set only `kind`, `site_id`, `claim_id`, `subject`, `message`, `evidence_url`, `evidence_note`, `language_code`, `submitter_name`, `submitter_email`, and since `0005` `topic` and `rights_confirmed` | `0002_security.sql`, `0005_contributions.sql` | Verified. Attempts to set moderator fields or a reference number were refused. |
| `submit_contribution(...)`: the one function the public form calls. It runs with the owner's rights so it can return the reference number, and sets only the fields a sender may supply. It cannot read a submission back | `0005_contributions.sql` | Verified. An unknown path, a photograph without a rights statement, a short message and a malformed email were each refused with nothing stored. |
| `guard_submission` trigger: gives every new submission its reference number and refuses it when the limits in `app_settings.submission_limits` are reached (30 an hour and 200 a day site-wide, 5 an hour from one email address). Staff are exempt | `0005_contributions.sql` | Tried on a local copy of the tables: the sixth submission from one address and the first beyond the site-wide limit were refused, through the function and through a plain insert. Not tried on staging, to avoid filling the queue. |
| Policy check: a new row must have status `new`, no moderator fields, and `submitted_by` empty or the caller's own id | `0002_security.sql` | Verified for the anonymous role. |
| Database checks on length and format of message, link and email | `0001_foundation.sql` | The short-message case was verified. |
| A submission never changes a record. A reviewer reads it and acts on it by hand. | Schema design | By design. |

**What is missing, and required before any public launch:**

- **Rate limiting is partial.** Since `0005` the database refuses new submissions beyond 30 an hour or 200 a day across the whole site, and beyond 5 an hour from one email address. It cannot tell one anonymous visitor from another, so there is no per-visitor limit: one sender can use up the hourly allowance and close the form to everyone until the hour passes. A per-visitor limit belongs at the hosting edge, with a challenge such as Turnstile, once hosting is chosen.
- **No CAPTCHA or similar challenge.** Cloudflare Turnstile is the intended choice.
- **The form's checks can be bypassed.** Because the publishable key is public, anyone can post directly to the `submissions` endpoint and skip the honeypot and the server action. Only the database checks apply to such a request. Limits therefore have to exist at the edge or in the database, not only in the form. One option is to remove the direct insert grant from `anon` and route all submissions through a server-side function that verifies a challenge token.
- **No moderation screen.** When one is built, submitted text and links must be shown as plain text, links must not be fetched automatically by the server, and external links must open without passing a referrer.
- **No notification** to staff when a submission arrives, and no cleanup of spam.

## 10. Content safety rules enforced by the system

These rules exist so that the platform cannot present unreviewed material as established fact, whoever or whatever produced it.

| Rule | Enforced by |
|---|---|
| A claim cannot be stored as verified without a reviewer, a verification time and a human-reviewed flag. | Table constraint `verified_needs_human_reviewer`. Applies to every session, including the SQL editor. |
| Only a signed-in reviewer can set a claim to verified, and the reviewer is stamped from the session. | Trigger `guard_claim_status`. |
| A site cannot be human_reviewed or published without a named reviewer, or published without a named publisher. | Table constraints `reviewed_needs_reviewer` and `published_needs_publisher`. |
| Only a reviewer can mark a site human_reviewed, and only an editor can publish or change a published site. | Trigger `guard_site_status`. |
| A restricted site can never be published. A family temple must be restricted or carry a recorded authorisation. | Table constraints `restricted_never_published` and `family_temple_needs_authorization`. |
| The research importer cannot produce a verified claim. Any status outside its allowed list becomes unverified. A claim keeps multi_source or single_source only if enough opened, accountable sources support it. | `scripts/build_research_import.py`. |
| Everything the importer writes is marked AI-assisted and unreviewed. Malayalam text it produces is marked machine translation. | Same script, using the `origin`, `review` and translation-origin columns. |
| The research import never deletes a record or a source, and never changes a record, a staff note, a resource or a link that a signed-in person has reviewed, edited, held or removed. | `scripts/research_import_merge.sql`. Rehearsed before every import by `db/dryrun/rehearse_import.sh`, with a pretend editor's work in place. |
| Outside resources (videos, photographs, articles) are imported as pending only, are never linked to a statement as evidence, and a resource a researcher flagged arrives restricted with the reason. Nothing is shown until an editor approves it. | Same merge file, and the policies on `external_resources` and `site_resources`. Checked on staging after the import of 28 November 2026: a visitor sees none of the 126. |
| Sources that nobody opened are not shown to the public and cannot support a claim. | Importer sets `is_public` from `was_fetched`. Policy on `sources`. Verified by test. |
| Unverified, community-contributed and rejected claims are never public. | Policy on `claims`. Verified by test. |
| An image cannot be stored without an author, a licence and a source page. | Not-null columns on `media_assets`. |
| In preview mode every page tells search engines not to index it, and a banner says the content is unreviewed. | `apps/web/src/app/[lang]/layout.tsx` sets the robots rule from the same database setting. |
| Production shows only published records unless someone deliberately changes a setting that only an admin can change. | Default in `0004_reference_data.sql`. Policy on `app_settings`. |

An honest limit: the constraints stop accidents and stop API users. They do not stop a database owner who deliberately writes a reviewer's id onto a row. The guard triggers step aside in a privileged session, where there is no signed-in user. Human review is a process as well as a constraint, and the process has not started: on staging there are no verified claims and no reviewed or published sites.

## 11. Privacy

- **Submitter contact details.** Name and email are optional. They are readable by reviewers, editors and admins, and by the submitter if they were signed in. A visitor cannot read any submission, including their own, which the anonymous test confirmed. The form tells people that their name and email are seen only by "our editors", which in database terms means reviewer and above.
- **Retention.** No retention period is defined. Deleting a submission leaves a copy of its contents in the audit log, without the sender's name and email (since `0005`). Before launch the founder should decide how long contact details and messages are kept.
- **Privacy notice.** The site has no privacy policy page. One is needed before the form is open to the public, and it should name the legal basis the founder chooses. This document does not give legal advice.
- **Restricted and family sites.** A restricted site is invisible to the public in every mode and cannot be published. The site type `family_temple` cannot be public without a recorded authorisation. Research notes live in a separate staff-only table.
- **Locations.** Every position carries an accuracy level and a method. Some sacred groves and shrines stand on private land. Whether to show exact coordinates for such places, or only the locality, is a policy decision that has not been made.
- **Staff profiles.** Display names are readable by staff only. Staff are not named on public pages.
- **Visitors.** The application sets no cookies and loads no analytics. The map page requests tiles from OpenStreetMap, which receives the visitor's IP address. Record pages link out to OpenStreetMap only when the visitor clicks.

## 12. Web hardening still to do

None of the following is in place. Each is confirmed absent by reading the code or configuration, except backups, where the state is unknown.

| Item | Detail |
|---|---|
| Security headers | Set in `next.config.ts` since 28 November 2026: Content-Security-Policy (this site, Wikimedia photographs and OpenStreetMap tiles only; inline scripts still allowed), X-Content-Type-Options, Referrer-Policy, X-Frame-Options with a frame-ancestors rule, Permissions-Policy and Cross-Origin-Opener-Policy. The browser never contacts Supabase directly, so the policy does not list it. Still needed: Strict-Transport-Security at the host once a domain is chosen, and a per-request policy without inline scripts. |
| Rate limiting | On the contribute path and on the data API. Best done at the edge. |
| Challenge on the form | Turnstile, verified on the server, with its secret in the host's secret store. |
| Dependency checks | There is no CI. Add `npm audit` or an equivalent, automated update pull requests, and secret scanning on the repository. |
| Automated tests in CI | Type check, lint, the database rule tests against staging, and the browser tests on every pull request. |
| Signed-in rule tests | Test accounts for each role on staging and tests that each role can do what section 5 says and nothing more. Also fixtures for a restricted site and a family temple. |
| Error monitoring | None. Whatever is chosen must not capture form contents or contact details. |
| Backups and restore | Nothing has been configured or checked beyond the plan's defaults, and no restore has been tried. A restore test into a scratch project is needed before real editorial work starts. |
| Cache refresh | Pages are cached for minutes and nothing triggers a refresh when a record is unpublished or restricted. A withdrawn record can stay visible until the cache expires. An explicit refresh on unpublish is needed before launch. |
| Sign-in hardening | When staff sign-in is built: email confirmation, multi-factor sign-in for reviewer and above, and sign-up closed or by invitation. |
| Map tiles | The public OpenStreetMap tile server has a usage policy that does not suit production traffic. Choose a tile provider. |
| Indexing | Confirm on the production build that preview mode is off, pages are indexable, and a sitemap lists only published records. |

## 13. Staging observations for the founder

1. **Open email sign-up is enabled on the staging project.** Anyone who knows the project address can create an account. Such an account becomes a contributor with no staff rights, so by design it gains almost nothing, but that has not been tested. Recommendation: turn sign-up off on staging until sign-in is actually built.
2. **The deploy inbox is still on staging.** See section 8. It is to be dropped at sprint close.
3. **The cloud workspace's network allowlist now includes the staging project's host, and that setting persists** for future sessions in the same environment. This was needed to run the application and tests against staging. The founder can review the full list, and remove the host when it is no longer wanted, in the environment's network settings. No work in this sprint needed the production host.
4. **Production was not inspected or changed.** The production project's dashboard settings were not opened. The founder should check one thing in particular: in the production project's GitHub integration, whether "Deploy to production" is switched on, and for which branch and directory. On staging the integration is linked to the repository with that switch off. The migrations in this repository live in `db/migrations`, not in the directory the integration reads, so a push would not apply them by itself. That is deliberate, and it should stay that way until the founder approves a production change.
5. **Staging shows unreviewed content on purpose.** Preview mode is on. Anyone with the staging address and publishable key can read the 33 source-supported records. That is acceptable for review and is the reason the preview must never be pointed at a public domain without the banner and the no-index rule.

## 14. Pre-production checklist

Nothing below is done unless marked. Every production step needs the founder's explicit approval at the time.

| # | Item | State |
|---|---|---|
| 1 | Drop `public._deploy_inbox` and `public._deploy_apply` on staging and confirm they never existed on production. | Open |
| 2 | Turn off open sign-up on staging. Decide the sign-up policy for production. | Open |
| 3 | Founder confirms production GitHub integration and other production settings. | Open |
| 4 | Fix the `has_role` test argument and add signed-in tests for every role. | Open |
| 5 | Add fixtures and tests for restricted sites and family temples. | Open |
| 6 | Root ignore file added (done). Enable GitHub secret scanning and push protection on the repository. | Partly done |
| 7 | Apply migrations 0001 to 0005 to production through a reviewed, tracked process. Do not run anything in `db/seed/`. | Open |
| 8 | Confirm on production that `public_min_record_status` is `"published"` and that no table lacks row level security. | Open |
| 9 | Rate limiting and Turnstile on submissions, including the direct API path. | Partly done: a site-wide and per-email limit in the database (`0005`). A per-visitor limit and a challenge at the hosting edge are open. |
| 10 | Security headers and content security policy. | Partly done: headers and a first policy are set and tested. Strict-Transport-Security at the host and a policy without inline scripts are open. |
| 11 | Backups configured and one restore tested. | Open |
| 12 | CI with type check, lint, rule tests, browser tests and dependency audit. | Open |
| 13 | Error monitoring that excludes personal data. | Open |
| 14 | Cache refresh when a record is unpublished or restricted. | Open |
| 15 | Privacy notice, retention period for submissions, and contact details removed from audit rows. | Open |
| 16 | Multi-factor sign-in on the Supabase, GitHub and hosting accounts, and for staff roles from reviewer up. | Open |
| 17 | A written procedure for assigning roles, and a decision on whether a reviewer may review their own research. | Open |
| 18 | A production tile provider for the map. | Open |
| 19 | Human review of every record before it is published. No record is published on the strength of AI-assisted research alone. | Open |
| 20 | A short incident note: who can rotate keys, who can switch the site to maintenance, and how to withdraw a record quickly. | Open |
| 21 | Anonymous-visitor rule tests pass on staging. | Done, 13 passed and 1 skipped at about 08:04 UTC on 28 November 2026 |
| 22 | No secret key, password or token in the repository or documents. | Done for this sprint. Keep checking. |
