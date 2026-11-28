# Kshetra Sannidhi: UX Specification

Status as of 28 November 2026. This document describes the reader-facing experience as built in the prototype (`apps/web`), the design system behind it, and the specification for the staff tools, which are **not built yet**. Sections say "built" or "specified" so the two are never confused.

## 1. Experience principles

1. **Search first.** The home page leads with a search box. A map is available but is never the centrepiece.
2. **Show the working.** Every statement carries an evidence label, and its sources are one tap away.
3. **Calm and credible.** Warm, quiet colours, generous type, no stock imagery standing in for real places, no decorative religious iconography used as ornament.
4. **Malayalam is not a translation layer.** Both languages have their own typography, line height and heading sizes. Content that exists only in one language is shown in that language and marked as such.
5. **Honest emptiness.** Empty districts, missing images and unknown facts are shown as what they are.
6. **Works on a modest phone.** Pages are server-rendered, need no client script to read, and fit a 390-pixel screen without sideways scrolling.

## 2. Information architecture (built)

Every address starts with a language: `/en` or `/ml`. A request without a language is redirected using the browser's preferred language, defaulting to English.

| Address | Page | Purpose |
|---|---|---|
| `/{lang}` | Home | Search, a real sample record, collections, districts, recent records, how to read a record, festivals, contribute |
| `/{lang}/temples` | Discover | Search and filter all visible records. Query parameters: `q`, `district`, `type`, `deity`, `collection` |
| `/{lang}/temples/{slug}` | Record | One sacred site: overview, statements grouped by kind with evidence, festivals, known gaps, sources, facts, record status |
| `/{lang}/districts` | Districts | All 14 districts south to north, with documented records, leads and a coverage table |
| `/{lang}/districts/{slug}` | District | Records in one district and its counts by stage |
| `/{lang}/festivals` | Festivals | Festivals from all records, grouped by Malayalam month where the source wording allows |
| `/{lang}/traditions` | Rituals and traditions | Ritual, offering, custom and legend statements across records, each linked back to its record |
| `/{lang}/sources` | Source registry | Every opened source with reliability, use policy and coverage |
| `/{lang}/about` | How we work | Principles, evidence labels, record stages, use of AI, source rules, rights, coverage |
| `/{lang}/contribute` | Contribute | A form that sends a correction or contribution to moderation |
| `/{lang}/map` | Map | Optional browsing by position, with the same records as a list |
| anything else | Not found | A real 404 in the reader's language |

Global elements on every page: a skip link, the research preview notice (only while preview mode is on), the header with primary navigation and language switch, and a footer with navigation, the tagline and a coverage or preview disclaimer.

Navigation labels: Temples, Festivals, Rituals and traditions, Districts, Sources, How we work. Contribute and Map are in the footer and the mobile menu.

## 3. Design system (built)

All tokens are defined once in `apps/web/src/app/globals.css`.

### Colour

| Token | Value | Use |
|---|---|---|
| paper | `#faf6ee` | Page background |
| paper-deep | `#f2eadb` | Section bands, hover fills |
| surface | `#fffdf8` | Cards and form fields |
| ink | `#211b16` | Body text and headings |
| ink-soft | `#4a4138` | Secondary text |
| ink-mute | `#6b6055` | Captions and metadata |
| line / line-strong | `#e3d8c4` / `#c9baa0` | Borders |
| laterite / laterite-deep | `#7b2d1c` / `#5a1f12` | Primary actions, links on hover, brand mark |
| brass | `#8a6116` | Eyebrows, rules, small accents |
| grove | `#2b5741` | Kavu and grove accents, positive counts |

The palette refers to Kerala's building materials: laterite stone, brass lamps, timber and palm-leaf paper, and the green of a kavu.

### Evidence labels

Each label has its own colour, icon and text. Colour is never the only signal.

| Label | Colours (text on background) | Icon | Meaning shown to readers |
|---|---|---|---|
| Verified | `#17603a` on `#e1f1e7` | check | Checked by a human reviewer against the sources |
| Multiple sources | `#155661` on `#dfeef0` | layers | Stated by two or more independent, accountable sources |
| Single source | `#33507f` on `#e7ecf6` | document | Stated by one accountable source, not yet corroborated |
| Traditional account | `#7a4f0c` on `#f6e9cf` | scroll | A tradition, legend or belief, recorded as it is told |
| Sources disagree | `#96341a` on `#f9e2d9` | split | Accountable sources differ; both accounts are shown |
| Outdated, community, unverified, rejected | `#55524c` on `#ecebe7` | document or clock | Not shown to the public except where policy allows |

No record carries "Verified" today, because no human has reviewed one.

### Typography

| Role | English | Malayalam |
|---|---|---|
| Headings | Fraunces (variable, optical size) | Noto Serif Malayalam |
| Body and interface | Source Sans 3 | Anek Malayalam |
| Codes and coordinates | System monospace | System monospace |

- Base size 17 px. Line height 1.6 for English and 1.85 for Malayalam; headings 1.15 and 1.5.
- Page titles are set smaller in Malayalam (for example 2.45 rem against 3.2 rem for the home title on desktop) because Malayalam words are wider.
- Type rules attach to the element that declares a language (`lang="ml"` or `lang="en"`), so an English name inside a Malayalam page is set in the English face and the other way round.
- Uppercase letter-spaced eyebrows are used in English only. Malayalam has no case, so its eyebrows are plain.
- Fonts are self-hosted by the framework. Latin faces are preloaded; Malayalam faces load when needed.

### Shape, spacing and motion

- Cards: 14 px radius, a hairline border and one soft shadow. Buttons and fields: about 10 px radius and at least 49 px high for touch.
- Content width: 76 rem maximum, with 20 px side padding on phones and 32 px from tablet up.
- One brass gradient rule under section headings is the only recurring ornament.
- Motion is limited to small hover transitions and is removed when the reader prefers reduced motion.

### Components

| Component | Notes |
|---|---|
| Status chip | Icon plus label, with the definition as a tooltip. Used wherever a statement appears. |
| Statement card | Chip, statement, translation notice with the original, conflict note, and a disclosure listing evidence. |
| Evidence item | Source title (external link), publisher, source code, reliability, locator, summary, optional short quotation, and whether it supports or contradicts. |
| Temple card | Type, name in the page language, name in the other language, place, presiding deity, counts of statements and sources. The whole card is one link. |
| Site art | A licensed image if one exists, with credit on the record page. Otherwise a type mark on a tinted panel labelled "No licensed image yet". |
| Search box | One field and a button, a plain GET form that works without script. |
| Filter bar | Search, district, type and deity selects, with collection chips beneath. |
| Coverage table | Districts by stage, with totals. |
| Language switch | Keeps the reader on the same page with the same filters. On a phone it shows only the other language. |
| Preview notice | A full sentence on desktop and a short one on phones. |

Icons are original line drawings: a Kerala-style tiered roof for temples, a tree and lamp-post for kavus, an arch for cave shrines and a standing lamp for shrines.

## 4. Page specifications (built)

### Home

1. Eyebrow, title, one-sentence explanation, the search box, and a link to browse everything.
2. Four counts taken live from the database: sites documented, sourced statements, sources opened and cited, districts started out of 14.
3. Beside the hero, a real sample from the best-sourced record: up to three statements with different evidence labels. This shows the product's main idea using real data rather than describing it.
4. "Ways in": five collections (kavus and folk shrines, cave and rock-cut shrines, goddess shrines, Shiva temples, Vishnu and Krishna temples) and a link to everything. Each shows its live count. Collections are saved filters, never hand-picked lists.
5. Districts, south to north, each with documented records and leads waiting.
6. Recently documented records.
7. "How to read a record": the five public evidence labels with their definitions.
8. Festivals drawn from the records.
9. A call to contribute and a plain statement that coverage is partial.

### Discover

- The filter form submits as a normal GET request, so results can be bookmarked and shared, and the page works without script.
- Search matches every recorded name of a site in English or Malayalam (including alternate names, with tolerance for spelling variation), and also locality, district and presiding deity.
- Empty result: a heading, a hint, and two actions (clear filters, tell us about a place).
- While results load, a skeleton of the same shape is shown.

### Record

Header: breadcrumb, type, name, the name in the other language, locality and district, and the record's stage ("Source-supported, awaiting human review"). An image with credit, or the labelled placeholder.

Main column, in order:

1. **Overview.** A short summary with a note that it was drafted with AI assistance, or that it is a machine translation of such a draft.
2. **What the sources say.** Statements grouped by kind in this order: deity, location, founding, history, inscriptions, architecture, heritage status, tradition and legend, festivals, rituals, offerings, customs, administration, visitor information, other.
3. **Festivals**, with timing in the source's own words.
4. **Not yet documented.** What the research looked for and could not evidence.
5. **Sources used on this page**, each with its code, publisher and reliability.

Side column: facts at a glance (type, presiding deity with local name, other deities, managing body, district, locality, coordinates with stated accuracy and an OpenStreetMap link), other recorded names, and "About this record" (stage, who compiled it, last updated, suggest a correction).

Rules:

- On a Malayalam page a statement is shown in Malayalam if a translation exists, marked "machine translation, not reviewed", with the original English one tap away. If no translation exists the original is shown in its own language.
- A conflict note appears on every statement that takes part in a disagreement.
- Evidence is collapsed by default to keep the page readable, and its count is always visible.

### Districts

A card per district with both names, documented count and leads, then a table of counts by stage. A district with no records says so and invites contributions.

### Festivals

Grouped by Malayalam month, read from the wording of each source, with a note that the grouping is only a guide. Festivals whose timing names no Malayalam month are listed separately. No Gregorian dates are computed, because most festivals move each year.

### Rituals and traditions

Statements of the kinds ritual, offering, custom and legend from all records, each with its label and a link to the exact statement on its record. The introduction says that a practice at one temple should not be assumed at another.

### Source registry

Counts by reliability, then every opened source grouped by reliability with code, title, publisher, coverage, the reason for its rating, its use policy, language and date opened. Sources that were found but not opened are not shown.

### How we work

Six principles, the evidence labels, the stages of a record, how AI was used and its limits, which sources count, rights and sensitive places, the status of the name, and today's coverage table.

### Contribute

Fields: what it is about, which record (preselected when arriving from a record), name of the place, the message, a link, other evidence, and optional name and email. The form says that nothing changes a record automatically and that contact details are seen only by editors. Errors are announced in place. Success replaces the form with a confirmation.

### Map

A Leaflet map with OpenStreetMap tiles and circle markers, zoomed to the records that have a stated position, with the same records as a list beside it and a count of how many records are positioned. Scroll-wheel zoom is off so the page scrolls normally.

### States

- **Not found:** a real HTTP 404 with links home and to the list.
- **Error:** a short apology and a retry button, in the page language.
- **No image, no coordinates, no managing body:** shown as "Not recorded" or the labelled placeholder, never hidden.

## 5. Bilingual rules (built)

1. Interface text comes from two dictionaries of identical shape (`src/i18n/en.ts` and `ml.ts`). The Malayalam dictionary was drafted by the assistant and needs review by a Malayalam editor.
2. Record content is never translated on the fly. What is stored is shown, with its language declared in the markup.
3. A Malayalam name appears only if a source showed it in Malayalam script. Where there is none, the English name is shown on the Malayalam page rather than an invented transliteration.
4. Evidence summaries, conflict notes, known gaps and festival timing exist in English only at present and are shown in English on Malayalam pages.
5. Numbers use Indian digit grouping. Dates use the reader's language.
6. Each page declares its alternate-language address.

## 6. Accessibility

Built and checked:

- Semantic landmarks, one `h1` per page, ordered headings, a skip link, visible focus rings, labelled form fields, and status and alert roles for results and errors.
- Language declared on the page and on every run of text in the other language, so screen readers switch voice.
- Evidence labels use icon, text and colour together.
- Automated accessibility checks (axe-core, WCAG 2.0, 2.1 and 2.2 at levels A and AA) pass on home, discover, districts, festivals, traditions, sources, how we work, contribute and a record page, in both languages and at desktop and phone sizes.
- No page scrolls sideways at 390 px or 1360 px.

Not yet done:

- Manual testing with a screen reader (NVDA, TalkBack, VoiceOver) in both languages.
- A full keyboard-only walkthrough by a person, including the map.
- Testing at 200 percent zoom and with user font overrides.
- Review of the Malayalam text by native readers of different ages.

Automated checks find only a share of accessibility problems, so the list above matters.

## 7. Performance approach (built, not measured in the field)

- Pages are prerendered and cached, with data refreshed on a timer of minutes. Record and district pages are generated ahead of time for known addresses and on first request for new ones.
- Reading a page needs no client script. Script is used for the language switch, the contribute form and the map.
- Images are not yet present. When they are, they will need defined sizes, lazy loading and a size budget.
- No Lighthouse or field measurement has been run yet. That is a next step once the site has a host.

## 8. Staff tools (specified, not built)

The database already supports everything below: roles, stage rules, review records, submissions and the audit log. The screens do not exist.

### Roles

| Role | May do |
|---|---|
| Contributor | Propose candidates and draft statements on records assigned to them |
| Researcher | Create and edit records up to "source-supported", add sources and evidence |
| Reviewer | Check statements against sources, mark statements verified, move a record to "human-reviewed", moderate submissions |
| Editor | Publish and unpublish reviewed records, manage translations |
| Admin | Manage staff roles, settings and deletions |

A person cannot review their own research. The database records who reviewed and who published.

### Screens

1. **Queue.** Records by stage and district, with assignee, age, number of statements, and flags (no Malayalam name, single-source only, disputed, possible duplicate, missing coordinates).
2. **Record workbench.** The public record on one side and the editing surface on the other. Each statement shows its evidence beside a preview of the cited source. Actions per statement: confirm, edit wording, change status, add evidence, mark disputed, reject, each with a required note.
3. **Source desk.** Register a source, rate its reliability with a reason, set its use policy, and record that it was opened and when.
4. **Review.** A checklist per record (names as in source, every date and number checked on the live page, legends labelled, conflicts recorded, Malayalam checked by a Malayalam reader, rights confirmed). Decisions: approved, changes requested, rejected.
5. **Publish.** Editors see human-reviewed records with a diff since the last published version. Publishing is one deliberate action and is logged.
6. **Submissions.** New, triaged, accepted, rejected and spam. Accepting a submission creates a draft statement tagged as community-contributed; it never edits a record directly.
7. **Duplicates.** Pairs suggested by name similarity and distance, with merge or dismiss.
8. **Audit.** Who changed what, and when.

### Rules the screens must enforce

- AI-drafted content is always visibly marked and can never be saved as verified or published by an automated step.
- Every status change needs a named person and a note.
- Restricted and family sites cannot be published without a recorded authorisation.
- Nothing is deleted from the public record silently: statements become outdated or rejected, and records are archived.

## 9. Mobile app direction (proposal)

An Android app on the same backend, built with Expo and sharing types and dictionaries with the web app. Reading first: search, record pages, saved places, and offline copies of saved records. Not started.

## 10. Open design questions for the founder

1. Is the visual direction right, or would you prefer something lighter or more traditional?
2. Should the brand mark be commissioned from a designer before any public launch? The current mark is a placeholder drawing.
3. Should Malayalam be the default language for visitors in Kerala?
4. How prominent should the research preview notice be once human-reviewed records exist?
5. Which photographs can we obtain with clear rights?
