# Kshetra Sannidhi: Architecture

**Status as of 28 November 2026:** working prototype on the staging database. Nothing is deployed to a public address, and the code is not yet in GitHub.

Kshetra Sannidhi is a bilingual (English and Malayalam) record of temples and sacred places, starting with Kerala. The system has three parts: a Postgres database on Supabase that holds every record as separately sourced statements, a Next.js web application that reads that database as an anonymous visitor would, and a research pipeline that turns researcher output files into a repeatable database import. This document describes how those parts fit together, what was verified during the sprint, and what is still unverified or not built. "Kshetra Sannidhi" is a working name.

## 1. System overview

```
                         Reader's browser
                               |
                               v
        +--------------------------------------------+
        |  Next.js 16 web app (apps/web)             |
        |  - proxy.ts: sends "/" to /en or /ml       |
        |  - pages under /[lang]/...                 |
        |  - cached data functions (src/lib/data.ts) |
        |  - one server action: contribute form      |
        +--------------------------------------------+
                               |
                 publishable key, public role only
                               v
        +--------------------------------------------+
        |  Supabase Postgres (STAGING project)       |
        |  - tables with row level security          |
        |  - views: site_cards, facets               |
        |  - functions: search_sites,                |
        |    research_coverage                       |
        +--------------------------------------------+
                               ^
             SQL applied by a project owner in the
             Supabase SQL editor (no stored credentials)
                               |
        +--------------------------------------------+
        |  Repository                                |
        |  db/migrations/   schema, security, views  |
        |  db/seed/         staging settings, import |
        |  research/raw/    researcher JSON files    |
        |  scripts/         import builder, inbox    |
        +--------------------------------------------+
```

The web application never holds a privileged database credential. It uses the Supabase publishable key, which maps to the `anon` database role, and the database decides what that role may read or write. The same rule applies to the scripts in `scripts/`.

## 2. Repository layout

| Path | What it holds |
|---|---|
| `apps/web/` | The Next.js application, its tests and its configuration. |
| `apps/web/src/app/[lang]/` | All pages. The language is the first path segment. |
| `apps/web/src/lib/` | Data access (`data.ts`), the Supabase client (`supabase.ts`), types, formatting helpers, collections and the locale helper. |
| `apps/web/src/i18n/` | Interface text in English (`en.ts`) and Malayalam (`ml.ts`). |
| `apps/web/src/components/` | Shared interface components. |
| `apps/web/tests/` | Security-rule tests that call the database as an anonymous visitor. |
| `apps/web/e2e/` | Browser tests (smoke, user flows, accessibility) written for Playwright. |
| `db/migrations/` | Four ordered SQL files: foundation schema, security, views and functions, reference data. |
| `db/seed/` | `staging_settings.sql` (turns on preview mode, staging only) and the generated `research_import.sql`. |
| `research/` | The research brief, raw researcher output (`raw/`), generated exports (`export/`) and the stable source code map (`source_codes.json`). |
| `scripts/` | `build_research_import.py` (raw files to SQL and exports) and `staging_inbox_post.py` (posts SQL text to the temporary staging inbox). |
| `docs/` | Project documents, including this one. |

## 3. Environments

| Environment | Supabase project ref | What happened in this sprint |
|---|---|---|
| Staging / development | `feolidpwxbxwpckuffuq` | The only project that was changed. Schema, security rules, reference data, staging settings and research imports were applied here. |
| Production | `pdwuaxzflhzpfdpavygz` | Not changed and not queried beyond an initial reachability check. Its dashboard settings were not inspected, because that access was declined during the session. |

Facts observed on the staging project through the dashboard: Postgres 17.12, free plan, region ap-southeast-1, a GitHub integration linked to `Karthaa/kshetra-sannidhi` with working directory `.`, and the integration's "Deploy to production" switch off. A Vercel integration is also listed on the project. None of this was checked on the production project.

### Why migrations live in `db/migrations` and not `supabase/migrations`

The staging project's GitHub integration watches the repository with working directory `.`. The Supabase integration looks for a `supabase/` folder at that location. If migrations were kept in `supabase/migrations`, pushing the repository could apply them automatically to whichever project the integration is pointed at, and the production project's integration settings have not been inspected. Keeping the files in `db/migrations` means nothing is applied unless a person applies it on purpose. Moving to `supabase/migrations` and the Supabase CLI is a reasonable later step, once the founder has confirmed how each project's integration is configured.

### How database changes reached staging

There is no database password, service-role key or access token in this workspace, by design. SQL was applied in the Supabase SQL editor under the founder's own signed-in dashboard session. Small statements were run there directly. Large files (the migrations and the research import) were first posted as text to a temporary inbox table on staging with the publishable key, then executed from the SQL editor by a function that refuses any text whose SHA-256 hash differs from the one computed locally. That mechanism is temporary and is described, with its risks and removal steps, in the security plan.

## 4. The web application

### 4.1 Framework and configuration

| Item | Value |
|---|---|
| Framework | Next.js 16.4.6, App Router, React 19.3 |
| Styling | Tailwind CSS 4.3 with design tokens in `src/app/globals.css` |
| Database client | `@supabase/supabase-js`, created once in `src/lib/supabase.ts` |
| Map library | Leaflet 1.9.4 (only on the map page) |
| Fonts | Fraunces and Source Sans 3 for Latin text, Noto Serif Malayalam and Anek Malayalam for Malayalam, loaded through `next/font/google` and served from the application itself |
| Config flags | `cacheComponents: true`, `partialPrefetching: false` |

`src/lib/supabase.ts` reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and refuses to start if the key looks like a secret key.

### 4.2 Pages

Every page exists in both languages, under `/en/...` and `/ml/...`.

| Route | Purpose |
|---|---|
| `/[lang]` | Home: search first, live counts, collections, districts, recent records, how to read a record, festivals, contribute. A map is deliberately not the centrepiece. |
| `/[lang]/temples` | Discovery: search box and filters for district, type and presiding deity, plus collection shortcuts. |
| `/[lang]/temples/[slug]` | A record: names, summary, statements grouped by type with evidence labels and evidence, festivals, known gaps, sources used, record stage. |
| `/[lang]/districts` and `/[lang]/districts/[slug]` | The 14 districts with coverage counts, and the records in one district. |
| `/[lang]/festivals` | Recorded festivals, grouped by Malayalam month where the source wording names one. |
| `/[lang]/traditions` | Statements of type ritual, offering, tradition and legend across records. |
| `/[lang]/sources` | The public source registry, grouped by reliability. |
| `/[lang]/about` | Principles, evidence labels, record stages, how AI is used, coverage table. |
| `/[lang]/contribute` | Correction and contribution form. |
| `/[lang]/map` | Secondary map of records that have a stated position, with an equivalent list. |
| `/[lang]/[...rest]` | Catch-all that returns the not-found page in the reader's language. |

### 4.3 Rendering and caching

The application uses the Next.js Cache Components model.

- Every read in `src/lib/data.ts` is a function marked `'use cache'` with `cacheLife("minutes")` and one or more tags (`config`, `sites`, `sources`, and `site:<slug>` for a single record). In Next.js 16.4 the `minutes` profile means a client stale time of 5 minutes, background revalidation after 1 minute, and expiry after 1 hour.
- Because the data functions are cached, most pages are prerendered at build time. The build therefore needs network access to the database. The last build generated 135 static pages.
- `generateStaticParams` supplies the two locales in the root layout, every visible record slug for `/temples/[slug]`, and every district slug for `/districts/[slug]`. A record that is added after a build is rendered on first request.
- Pages that depend on the query string (`/temples` with filters, `/contribute?site=...`) read `searchParams` inside a `<Suspense>` boundary, so the page shell is static and the results stream in.
- `partialPrefetching` is deliberately `false`. With it on, a request for a record address that does not exist was answered with a 200 status and a shell before the lookup finished. With it off, the same request returns a real 404 (both behaviours were observed against the running production build). Next.js states that Partial Prefetching will be enabled everywhere in the next major release and the older configuration removed, so this choice must be revisited on the next major upgrade.
- Cache tags are defined but nothing calls `revalidateTag` yet. Today, a change in the database appears on the site when the cache lifetime runs out or after a new build. An on-demand revalidation hook is a planned item for the editorial tools.

### 4.4 Language routing

`src/proxy.ts` (the Next.js 16 name for middleware) handles requests that have no language prefix. It reads the `Accept-Language` header, picks the highest ranked language that the site supports, and redirects, falling back to English. It skips Next.js internals and paths that look like files. Any other unknown path under a language reaches the catch-all route and returns 404. The root layout lives at `src/app/[lang]/layout.tsx`, sets `<html lang>` from the path, and reads the locale through `next/root-params`.

### 4.5 Internationalisation approach

- **Interface text** lives in two dictionaries with the same shape (`Dictionary = typeof en`). TypeScript fails the build if the Malayalam dictionary is missing a key. The Malayalam interface text was drafted by the build assistant and has not been reviewed by a Malayalam editor.
- **Record content** is stored in its language of composition and is never overwritten. Names carry a language code, a script code and a flag for "as found in source". Translations of statements are stored in a separate table beside the original and carry an origin (`human_translation` or `machine_translation`) and a review state.
- **Display rule:** on a Malayalam page a statement is shown in Malayalam if a translation exists, with a visible "machine translation, not reviewed" label and the original one click away. If no translation exists, the original is shown and marked with its own `lang` attribute. A Malayalam name is shown only if one was recorded from a source. The application does not transliterate names.
- **Typography** is language-aware. Elements carry `lang` attributes, and the stylesheet applies Malayalam fonts, larger line height and smaller heading sizes to Malayalam text.
- Adding a language means adding a row to `languages`, a dictionary file and a locale entry in `src/i18n/config.ts`. Eight further Indian languages are already listed in `languages` as inactive.

### 4.6 Search

Search is a database function, `public.search_sites(q, p_district, p_type, p_deity, p_limit, p_offset)`. It runs with the caller's rights, so it can only return records the caller may see. It matches the query against every recorded name of a site (substring match, or `pg_trgm` word similarity of at least 0.5), the locality, the district name and the presiding deity, in English and in Malayalam script. Results are ordered by name similarity, then south to north by district. A trigram index on `lower(site_names.name)` supports the name match. The collection shortcuts on the discovery page (kavus, cave shrines, goddess shrines, Shiva, Vishnu and Krishna) are filters applied in the application over the search result, defined in `src/lib/collections.ts`.

This is adequate for hundreds to low thousands of records. It has no ranking by popularity, no transliteration matching between scripts (a Malayalam query only finds records that have a Malayalam name or Malayalam reference labels), and no pagination in the interface yet (the page requests up to 200 results).

### 4.7 The map

The map is a secondary page, reached from the footer. It uses Leaflet with the public OpenStreetMap tile server and shows only records with a recorded position, alongside a plain list of the same records. The OpenStreetMap tile usage policy does not allow heavy use of the public tile servers, so a proper tile provider (or self-hosted tiles) is required before the site receives real traffic. Tiles could not be loaded inside the build environment because of its network rules, so the tile layer itself was not visually verified during the sprint. The markers and the list were.

### 4.8 Writing data: the contribute form

The only write path in the application is the contribute form. It is a server action (`src/app/[lang]/contribute/actions.ts`) that validates the input and inserts one row into `submissions` as the public role. Submissions go to a moderation queue. They never change a record. There is no rate limiting or CAPTCHA yet. See the security plan.

## 5. The database in one paragraph

A sacred site is an identity row. Every fact about it is a separate claim with its own evidence status, and every claim is tied to registered sources through evidence rows. Sites move through a pipeline (candidate, in research, source-supported, human-reviewed, published), and the database itself refuses to mark anything verified, reviewed or published without a named person in the right role. Row level security is enabled on every table. The full reference is in `KSHETRA_SANNIDHI_DATABASE_ARCHITECTURE.md`.

## 6. The research pipeline

1. Researchers (AI research agents in this sprint) follow `research/RESEARCH_BRIEF.md` and write one JSON file per group of districts into `research/raw/`. Each file lists the sources that were opened, the researched sites with their statements and evidence, and candidate leads.
2. `scripts/build_research_import.py` reads all raw files and writes `db/seed/research_import.sql` plus exports in `research/export/` (JSON, CSV and an import report). It enforces the evidence rules mechanically, whatever the researcher wrote: no statement may arrive as verified, evidence citing an unopened source is dropped, a statement is downgraded if it lacks the accountable sources its label requires, and a site is source-supported only if at least one publishable statement survives.
3. The generated SQL is a merge, not a replacement, and is safe to run again: it adds and updates in place, never deletes a record or a source, and leaves alone anything a signed-in person has worked on. It uses deterministic identifiers, so re-running an import keeps the same record ids and source codes. `db/dryrun/rehearse_import.sh` rehearses it on a throwaway local database first.
4. The SQL is applied to staging as described in section 3.

Every imported row is marked `origin = 'ai_assisted'` and `review = 'unreviewed'`. The methodology, source rules and data-quality policy have their own documents.

## 7. Deployment status

Stated plainly:

- **Nothing is deployed.** The application has only been built and run inside the cloud build environment, against the staging database.
- **The code is not in GitHub yet.** The repository `Karthaa/kshetra-sannidhi` was empty when last checked. This workspace has no linked GitHub account, so it cannot push. At the time of writing the work exists only as a local repository inside the cloud workspace, with no remote configured. A cloud workspace is temporary, so the code is not safe until it has been pushed or copied out.
- **Intended target:** the founder's delivery platform is Orunbase, which targets Cloudflare. Running Next.js on Cloudflare Workers normally goes through `@opennextjs/cloudflare`. Its compatibility with Next.js 16.4 Cache Components is **unverified**. It was not tested in this sprint.
- **Fallback:** the application runs on any Node.js host with `npm run build` and `npm start`. Vercel is another option, and a Vercel integration is already listed on the Supabase staging project, but nothing was configured there.
- **Before any public deployment:** the items in the security plan's pre-production checklist apply, and a public preview of unreviewed records is a founder decision.

## 8. Running it locally

Requirements: Node.js 20 or newer and network access to the staging Supabase project.

```
cd apps/web
cp .env.example .env.local      # then fill in the staging URL and the publishable key
npm install
npm run build
npm start                       # http://localhost:3000
```

`.env.local` holds three values: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL`. Only the publishable key belongs there. Never put a secret or service-role key in this file. All `.env*` files except `.env.example` are ignored by git.

Tests:

| Command | What it does |
|---|---|
| `npm run typecheck` | Generates route types and runs the TypeScript compiler. |
| `npm run lint` | Runs ESLint with the Next.js rules. |
| `npm run test:db` | Runs `tests/rls.test.mjs`: calls the database as an anonymous visitor and checks what can and cannot be read or written. Point it at staging only. |
| `npm run test:e2e` | Runs the Playwright suite in `e2e/` against a built, running server, on a desktop and a mobile profile. Run `npm run build` first. |
| `npm test` | Runs all four in order. |

What was actually executed on 28 November 2026 in the build environment: the type check, ESLint, the production build, the security-rule tests (13 passed, 1 write test skipped by design) and the browser suite. The exact browser-suite totals of the final run are recorded in the sprint status document and are not repeated here. One note for anyone building behind an HTTP proxy: Node's built-in `fetch` ignores proxy environment variables unless `NODE_USE_ENV_PROXY=1` is set. The build environment needed it. A normal machine does not.

## 9. Admin and review tools

There is no admin interface. The database already contains what such an interface needs (staff roles, review and publish guards, a submissions queue, verification review rows, an audit log, data-quality views and a duplicate finder), and the workflow is specified in the UX specification. Until the tools are built, staff work would have to be done through the Supabase dashboard by a project owner, which is acceptable for a prototype and not for regular editorial work. Building sign-in, role assignment and the review screens is the first item after the sprint.

## 10. Known limitations and next steps

1. No deployment, no GitHub history, no continuous integration.
2. No editorial interface. Nothing can be human-reviewed or published except by hand in the database.
3. All record content is AI-assisted and unreviewed. The site runs in preview mode and marks itself as not indexable.
4. Cloudflare compatibility through OpenNext is unverified.
5. No on-demand cache revalidation. Content changes appear after the cache lifetime or a rebuild.
6. Search has no cross-script matching and no pagination in the interface.
7. The map depends on the public OpenStreetMap tile server.
8. The contribute form has no rate limiting or CAPTCHA.
9. No licensed images are in the record yet, so every card shows a placeholder mark.
10. Malayalam interface text and all Malayalam translations need review by a Malayalam editor.
11. The temporary deploy inbox on staging must be removed at sprint close (see the security plan).

## 11. Decision log

| Decision | Reason |
|---|---|
| Store facts as claims with evidence, not as fields on a temple row | Trust is the product. A fact needs its own status, sources and review history, and conflicting accounts must be able to sit side by side. |
| Enforce review and publishing rules in the database | The rules must hold whichever tool writes to the database, including scripts and future admin screens. |
| Web app uses only the public role | No privileged credential exists in the application, so a bug in the app cannot expose unpublished or staff-only data. |
| Preview mode as a database setting, default off | Staging can show source-supported records for founder review. A fresh or production database shows only published records unless someone changes the setting on purpose. |
| Migrations in `db/migrations`, applied by hand | Avoids an accidental automatic apply through the Supabase GitHub integration, whose production configuration has not been inspected. |
| Hash-pinned inbox to move large SQL to staging | Lets a large, reviewed file reach the SQL editor without any stored credential. Temporary, and removed at sprint close. |
| Next.js App Router with Cache Components | Pages are mostly static and fast, while the data stays in the database and refreshes on a short lifetime. |
| `partialPrefetching: false` | An unknown record address must return a real 404, not a 200 shell. |
| Language as the first URL segment, redirect by `Accept-Language` | Stable, shareable, indexable addresses per language, and Malayalam readers land on Malayalam by default. |
| Dictionaries typed from the English file | A missing Malayalam key is a build error, not a blank label in production. |
| Original text never replaced, translations stored beside it with origin and review state | The founder's rule that original-language information is never silently replaced, made structural. |
| Search in Postgres with `pg_trgm` | No extra service to run at this size. Runs under the caller's rights, so it cannot leak hidden records. |
| Search, not a map, as the home page centrepiece | A founder requirement. Many records have no reliable position, and a map would overstate coverage. |
| Leaflet with OpenStreetMap tiles for the secondary map | No API key and no cost for a prototype. Must be replaced by a proper tile provider before real traffic. |
| Deterministic ids in the research import | Re-running an import does not change record addresses, source codes or links. |
| Source codes in an append-only map file | A source keeps its public code (`KS-SRC-NNNN`) for life, even when imports are rebuilt. |
