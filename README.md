# Kshetra Sannidhi

A source-backed, bilingual (Malayalam and English) record of temples and sacred places, beginning with the 14 districts of Kerala. "Kshetra Sannidhi" is a working name.

**Status: prototype on a staging database.** Records were compiled with AI assistance from cited sources and have not been reviewed by a human editor. Nothing is deployed, and nothing here is production-ready. See `docs/KSHETRA_SANNIDHI_SPRINT_STATUS.md` for exactly what exists and what was tested.

## What makes it different

A temple page is not one block of trusted text. A site is an identity record, and every fact about it is a separate statement with its own evidence label (multiple sources, single source, traditional account, sources disagree, verified by a human) and its own list of sources. Tradition is never presented as history, disagreement is kept, and original-language text is never silently replaced.

## Repository layout

| Path | What it holds |
|---|---|
| `apps/web` | The website: Next.js 16 (App Router), TypeScript, Tailwind 4. Reads the database as an anonymous visitor only. |
| `db/migrations` | The database schema, security rules, views, functions and reference data, in order. |
| `db/seed` | `staging_settings.sql` (turns on research preview, staging only) and `research_import.sql` (generated). |
| `research` | The research brief, the raw output of each research worker, and exports (`export/*.csv`, `export/kerala_sites.json`). |
| `scripts` | `build_research_import.py` turns raw research into SQL and exports. `staging_inbox_post.py` is a temporary helper described in the Security Plan. |
| `docs` | Project documents. Start with `KSHETRA_SANNIDHI_HANDOVER.md`. |

## Run the website locally

You need Node 20.9 or newer.

```bash
cd apps/web
cp .env.example .env.local   # then fill in the STAGING project URL and its publishable key
npm install
npm run build
npm start                    # http://localhost:3000
```

Only the publishable (client-side) key is ever needed. Do not put a secret or service-role key in any file in this repository; the app refuses to start with one.

## Tests

```bash
cd apps/web
npm run typecheck   # generate route types, then TypeScript
npm run lint        # ESLint
npm run test:db     # security-rule tests, run as an anonymous visitor against the database in .env.local
npm run test:e2e    # browser, flow and accessibility tests against the built site (run npm run build first)
```

`npm run test:db` must point at staging, never production. One test that stores a marked submission is skipped unless `KS_TEST_WRITE=1` is set.

## Database

Apply the files in `db/migrations` in numeric order to an empty Supabase project, then `db/seed/staging_settings.sql` on staging only. `docs/KSHETRA_SANNIDHI_DATABASE_ARCHITECTURE.md` explains the model, and `docs/KSHETRA_SANNIDHI_SECURITY_PLAN.md` explains who can read and write what.

Migrations are kept in `db/migrations` rather than `supabase/migrations` on purpose, so that a Supabase GitHub integration cannot apply them without someone deciding to.

## Research data

```bash
python3 scripts/build_research_import.py   # rebuilds db/seed/research_import.sql and research/export/*
bash db/dryrun/rehearse_import.sh           # rehearses the import on a throwaway local database
```

The import is a merge: it adds and updates in place, never deletes a record or a source, and leaves alone anything a signed-in person has worked on. `docs/KSHETRA_SANNIDHI_HANDOVER.md` section 5 gives the steps for applying it to staging.

The importer enforces the evidence rules mechanically. It never emits a "verified" status, it drops evidence that cites a source nobody opened, and it downgrades statements that lack an accountable source. Read `docs/KSHETRA_SANNIDHI_RESEARCH_METHODOLOGY.md` before adding records.

## Rules that do not bend

1. Never fabricate a temple record, a source or a historical reference.
2. Never publish an unverified claim as fact, and never let software mark anything verified or published.
3. Never silently replace original-language information.
4. Never expose a secret, and never touch production without explicit approval.
5. Never claim the platform covers every temple.
6. Never use copyrighted text or images without the right to do so.
