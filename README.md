<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/logo/svg/kshetra-sannidhi-stacked-reverse.svg">
  <img src="brand/logo/svg/kshetra-sannidhi-stacked-colour.svg" alt="Kshetra Sannidhi" width="300">
</picture>

### The sacred places of Kerala, recorded with their sources

**ക്ഷേത്ര സന്നിധി** · A bilingual, source-backed record of Kerala's temples, kavus and sacred heritage

[**Visit the live site**](https://kshetra-sannidhi.vercel.app) · [**Read the case study**](https://kshetra-sannidhi.vercel.app/en/project) · [**Malayalam**](https://kshetra-sannidhi.vercel.app/ml)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_RLS-3ECF8E?logo=supabase&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-~470_tests-2EAD33?logo=playwright&logoColor=white)
![Languages](https://img.shields.io/badge/Languages-English_·_മലയാളം-1F3D2F)

<br>

<img src="docs/readme/home.jpg" alt="The Kshetra Sannidhi home page: a search box and a photograph of Sree Padmanabhaswamy Temple" width="900">

<sub>Founded and built by <a href="https://www.linkedin.com/in/sreehariskartha/"><b>Sreehari S Kartha</b></a> · <a href="https://kshetra-sannidhi.vercel.app/en/support">☕ Buy me a coffee</a></sub>

</div>

---

## The story

It started with a simple question at home: **which day is Ekadasi this month?**

The calendar on our wall said one day. An app on my phone said another. A forwarded message in the family group said a third. When I reached the temple, the board near the counter had its own answer, and the person there explained, patiently, that it depends on which rule you follow and on where you watch the sunrise from.

Nobody was wrong, exactly. But nobody showed their working either.

Once I started noticing it, I saw the same thing everywhere. The same temple was spelt four different ways in English, and its Malayalam name was often missing altogether. Darshan timings were copied from one site to the next with no date and no source. Festival dates were marked "approximate", if they were marked at all. Stories and history were mixed together, and nothing said which was which. For a place as rich in temples as Kerala, the information about them was scattered across Devaswom notices, tourism pages, old books and word of mouth, and very little of it told you where it came from.

So I decided to build the thing I wished existed: a place where **every statement about a temple shows the source behind it**, where Malayalam stands beside English instead of being translated away, and where gaps and disagreements are shown openly instead of being smoothed over.

The research proved the hunch right. I reviewed six popular Malayalam calendar apps, and **none of them states how its dates are calculated, or for which place**. In 2026, the Guruvayur Ekadasi was observed on 21 November, while another widely used rule points to 20 November. A single "correct" date doesn't exist until you say which rule and which place. That is why the calendar on this site shows its method, and labels every value *calculated, confirm with the temple*.

That is Kshetra Sannidhi: *kshetra* (temple) and *sannidhi* (sacred presence), recorded carefully, one source at a time.

---

## What it does

<table>
<tr>
<td width="50%" valign="top">

**Temple records built from evidence**<br>
Each temple is a record of separate statements. Every statement carries an evidence label and links to the sources that support it. Tradition and belief are marked apart from history.

</td>
<td width="50%" valign="top">

**A Malayalam calendar that shows its working**<br>
Its own astronomical engine works out the Malayalam month, tithi and nakshatra for a chosen place in Kerala, checked against the Government of India's Rashtriya Panchang.

</td>
</tr>
<tr>
<td><img src="docs/readme/temple.jpg" alt="A temple record for Guruvayoor Sree Krishna Swamy Temple, with a credited photograph"></td>
<td><img src="docs/readme/calendar.jpg" alt="The Malayalam calendar for December 2026, with the day's star and tithi for Thrissur"></td>
</tr>
<tr>
<td valign="top">

**Fully bilingual**<br>
Every page exists in English and Malayalam, with names kept as the sources write them.

</td>
<td valign="top">

**Search that forgives spelling**<br>
Search in English or Malayalam. Close spellings such as *Guruvayur* and *Guruvayoor* still match.

</td>
</tr>
<tr>
<td><img src="docs/readme/home-ml.jpg" alt="The home page in Malayalam"></td>
<td><img src="docs/readme/search.jpg" alt="Search results for bhagavathi, grouped into temples and deities"></td>
</tr>
<tr>
<td valign="top">

**Festivals, honestly dated**<br>
150 festivals, each one telling you whether its timing is a recurring Malayalam-calendar pattern or a date confirmed with the temple.

</td>
<td valign="top">

**8,774 more places, openly listed**<br>
Places of worship that OpenStreetMap knows about but this site hasn't documented yet, each with a way for readers to send what they know.

</td>
</tr>
<tr>
<td><img src="docs/readme/festivals.jpg" alt="The festivals page with a district filter and an explanation of how timing is shown"></td>
<td><img src="docs/readme/listed.jpg" alt="Places listed in OpenStreetMap, with search and a district filter"></td>
</tr>
</table>

**Also built:** an evidence panel on every record, an interactive map with clustered markers, district and deity pages, stories and traditions, a sacred-groves and heritage section, a source registry, a contribution form with reference numbers and rate limits, and an editor's desk with staff sign-in and a review queue.

<div align="center">
<img src="docs/readme/temple-evidence.jpg" alt="The evidence summary and at-a-glance panel on a temple record" width="680">
<br><br>
<img src="docs/readme/mobile-temple.jpg" alt="A temple record on a phone" width="260">
&nbsp;&nbsp;&nbsp;
<img src="docs/readme/mobile-calendar.jpg" alt="The Malayalam calendar on a phone, in Malayalam" width="260">
<br>
<sub>Designed for phones first, readable from 320-pixel screens up.</sub>
</div>

---

## What the research found

| | |
|---:|:---|
| **126** | temples documented across all **14** districts of Kerala |
| **816** | statements, each tied to its sources |
| **355** | sources catalogued, each with a reliability rating and terms of use (344 rated high or medium) |
| **150** | festivals recorded |
| **47** | records with an openly licensed photograph, credited to its author |
| **8,774** | more named places from OpenStreetMap, not documented yet (from 11,187 raw entries; only 63 matched a record here) |

A few things stood out:

- **Malayalam is the biggest gap.** Only 23 of 126 records have a Malayalam name taken from a source, and only 29 of 355 sources are in Malayalam. That is where the next round of research has to go.
- **Most temples aren't reliably documented anywhere.** The OpenStreetMap comparison shows how much is still unrecorded.
- **Calendars rarely show their working.** None of six popular calendar apps states its method. This site's engine matched the Rashtriya Panchang for 2026 to 2027: all 400 tithi endings and 390 nakshatra endings fell within one minute.
- **Positions are thin.** 78 of 126 records have a map position, and every one is marked approximate on the map.
- **A careful start, not a complete list.** Another 24 candidates and 4 records in research stay hidden until they have enough sources.

---

## How it is built

```mermaid
flowchart LR
    R["Research rounds<br/>(sources, quotes, ratings)"] --> I["Research import<br/>(a repeatable merge)"]
    I --> DB[("Supabase Postgres<br/>row-level security on every table")]
    DB --> W["Next.js 16 website<br/>English + Malayalam"]
    P["Panchangam engine<br/>(astronomy-engine)"] --> W
    O["OpenStreetMap extract<br/>(ODbL)"] --> W
    V["Readers' contributions"] --> DB
    DB --> D["Editor's desk<br/>(review queue)"]
```

- **Evidence model.** Labels: *Verified*, *Source documented*, *Community submitted* and *Sources differ*, plus a separate *Tradition or belief* marker. Software never marks anything Verified. Only a human reviewer can.
- **Secure by default.** The website holds only a publishable key, and row-level security decides what the public can read. Migrations live outside Supabase's auto-apply folder, so none runs without someone deciding to.
- **Its own calendar engine.** `packages/panchangam` uses astronomy-engine with the Lahiri ayanamsa and Kerala's sankramam rule for month starts. It has its own tests against the Rashtriya Panchang.
- **Tested.** TypeScript in strict mode, ESLint, database security tests run as an anonymous visitor, and about 470 Playwright browser tests, including accessibility checks.
- **Read-only showcase mode.** The live site runs from a saved snapshot of the database (`KS_SNAPSHOT=replay`), so it stays online while the database is paused.

**Stack:** Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, RLS, Auth) · Leaflet + OpenStreetMap · Playwright · Python for the research pipeline · Vercel

---

## Status

This is a **working prototype and research preview**, not a finished product.

- The full backend is built and connected: the database, the contribution form and the editor's desk. The database is **paused for now** because its free hosting slot is in use by another project. The live site reads from a snapshot saved on 14 December 2026, so everything can be browsed, but sending contributions and staff sign-in are closed until the database is switched back on.
- Records were compiled with AI assistance from cited sources. **No record has been reviewed by a human editor yet**, so none is marked Verified, and the Malayalam text hasn't had a native-speaker review.
- The site covers a careful selection of temples. It doesn't claim to cover every temple in Kerala. "Kshetra Sannidhi" is a working name.

---

## For developers

<details>
<summary><b>Run it locally</b></summary>

You need Node 20.9 or newer.

```bash
cd apps/web
npm install

# Option A: from the saved snapshot, no database needed
KS_SNAPSHOT=replay npm run build
KS_SNAPSHOT=replay npm start          # http://localhost:3000

# Option B: against your own Supabase project
cp .env.example .env.local            # fill in the project URL and its publishable key
npm run build && npm start
```

Only the publishable (client-side) key is ever needed. Don't put a secret or service-role key in any file in this repository. The app refuses to start with one.

</details>

<details>
<summary><b>Tests</b></summary>

```bash
cd apps/web
npm run typecheck   # generate route types, then TypeScript
npm run lint        # ESLint
npm run test:db     # security-rule tests, run as an anonymous visitor against the database in .env.local
npm run test:e2e    # browser, flow and accessibility tests against the built site (run npm run build first)
```

`npm run test:db` must point at a staging database, never production.

</details>

<details>
<summary><b>Repository layout</b></summary>

| Path | What it holds |
|---|---|
| `apps/web` | The website: Next.js 16 (App Router), TypeScript, Tailwind 4. |
| `packages/panchangam` | The Malayalam calendar engine and its tests. |
| `db/migrations` | The database schema, security rules, views, functions and reference data, in order. |
| `db/seed` | Staging settings and the generated research import. |
| `research` | The research brief, raw research output and exports. |
| `scripts` | The research import builder and the OpenStreetMap list builder. |
| `brand` | The logo and its generator. |
| `docs` | Project documents. Start with `KSHETRA_SANNIDHI_HANDOVER.md`. |

</details>

<details>
<summary><b>Database and research data</b></summary>

Apply the files in `db/migrations` in numeric order to an empty Supabase project, then `db/seed/staging_settings.sql` on staging only. `docs/KSHETRA_SANNIDHI_DATABASE_ARCHITECTURE.md` explains the model, and `docs/KSHETRA_SANNIDHI_SECURITY_PLAN.md` explains who can read and write what.

```bash
python3 scripts/build_research_import.py   # rebuilds db/seed/research_import.sql and research/export/*
bash db/dryrun/rehearse_import.sh           # rehearses the import on a throwaway local database
```

The import is a merge: it adds and updates in place, never deletes a record or a source, and leaves alone anything a person has worked on. It never emits a "verified" status, drops evidence that cites a source nobody opened, and downgrades statements that lack an accountable source. Read `docs/KSHETRA_SANNIDHI_RESEARCH_METHODOLOGY.md` before adding records.

</details>

### Rules that don't bend

1. Never fabricate a temple record, a source or a historical reference.
2. Never publish an unverified claim as fact, and never let software mark anything verified.
3. Never silently replace original-language information.
4. Never expose a secret, and never touch production without explicit approval.
5. Never claim the platform covers every temple.
6. Never use copyrighted text or images without the right to do so.

---

## Credits

- **Photographs** come from Wikimedia Commons under open licences. Each is credited to its author on the site, and the credit is visible in the screenshots above.
- **Listed places and map data** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the Open Database License.
- **Calendar validation** used the Rashtriya Panchang published by the Positional Astronomy Centre, India Meteorological Department.

---

<div align="center">

## The founder

<img src="docs/readme/founder.png" alt="Sreehari S Kartha" width="150">

### Sreehari S Kartha
**Founder of Kshetra Sannidhi**

I founded Kshetra Sannidhi and built it end to end: the research method, the database, the website, the Malayalam calendar engine and the tests.

[![Portfolio](https://img.shields.io/badge/Portfolio-sreehariskartha.vercel.app-10291D)](https://sreehariskartha.vercel.app)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-sreehariskartha-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/sreehariskartha/)
[![GitHub](https://img.shields.io/badge/GitHub-Karthaa-181717?logo=github&logoColor=white)](https://github.com/Karthaa)
[![Live site](https://img.shields.io/badge/Live_site-kshetra--sannidhi.vercel.app-1F3D2F)](https://kshetra-sannidhi.vercel.app)

If the project is useful to you, you can support the work:

[![Buy me a coffee](https://img.shields.io/badge/☕_Buy_me_a_coffee-Support_the_project-8A6A1F?style=for-the-badge)](https://kshetra-sannidhi.vercel.app/en/support)

</div>
