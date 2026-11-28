# Kshetra Sannidhi: UI Audit and Design Direction

28 November 2026. This answers phases 1 and 2 of the founder's frontend brief: what exists, what is weak, and the direction proposed before any screen is changed. Everything under "What exists" was read from the code or seen in the running build. Proposals are marked as proposals.

## 1. What exists (inspected, not assumed)

| Area | Finding |
|---|---|
| Framework | Next.js 16.4.6 with the App Router, React 19.3, TypeScript 5, Tailwind CSS 4.3. One app in `apps/web`. |
| Routing | Every page lives under `/[lang]` (`en`, `ml`). A proxy redirects bare addresses by browser language. Unknown addresses return a real 404. |
| Styling | Design tokens in one stylesheet (`src/app/globals.css`), utilities in components. 13 shared components, 11 page types. |
| Data | Live Supabase staging project, read as an anonymous visitor through the publishable key. No mock data and no localStorage anywhere. Row level security on every table. |
| Authentication | The database has staff roles and profiles. The website has no sign-in screen and no signed-in features. |
| Storage | No storage buckets. No images are stored. |
| Writes | One: the contribution form, a server action that inserts into a moderation queue. |
| Packages | `@supabase/supabase-js`, `leaflet`. Test tools: Playwright, axe-core. No UI kit, no icon library, no animation library. |
| Deployment | None. It runs locally and on the founder's PC. Production is untouched. |

### Works today and must be preserved

Search in English and Malayalam, filters by district, type and deity, language switching that keeps the page, record pages where every statement carries its evidence label and sources, the research-preview notice and no-index rule, the contribution form into moderation, district coverage, festivals grouped by Malayalam month, the source registry, and an optional map. Automated checks on the current build: 13 security tests and 103 browser and accessibility tests passed.

### Data limits that shape the design

32 records are visible, in 10 of 14 districts. 4 records have a Malayalam name seen in a source. 19 have coordinates. There are no licensed photographs yet, no confirmed festival dates for any year, no long-form articles, and no human-reviewed records. The interface has to look complete with this much and must not fill gaps with invented content.

## 2. Audit against the brief

| # | Weakness | Why it matters |
|---|---|---|
| 1 | The palette is warm paper with a laterite red accent and a soft serif. The brief asks for ivory, deep forest green, muted brass and charcoal. The current look is also close to a common machine-made default. | Identity |
| 2 | No photographs. Every card and record shows a drawn placeholder mark. | Discovery is not image-led, pages feel unfinished |
| 3 | The home page repeats one card grid three times, and most headings carry a small capital label above them. | Reads as a template |
| 4 | Navigation is eight flat links and only appears in full from 1280 px. The header is not sticky. There is no Explore, Heritage or Stories. | Wayfinding |
| 5 | Search is a plain form: no suggestions, no sorting, no paging, no category-aware results. | Search is the core feature |
| 6 | The record page is one long column: no photograph, no section navigation, no share, no directions, no nearby places. | The most important page |
| 7 | Missing journeys: deity directory and deity pages, sacred groves and heritage, stories, methodology, editorial and corrections policy, privacy, terms, contact. | Information architecture |
| 8 | The contribution form has one generic path. | The brief lists six kinds of contribution |
| 9 | The map has no list toggle, no "near me" and no directions. | Secondary discovery |
| 10 | Icons are hand-drawn one by one. Motion is nearly absent and has no rules. | Design system |
| 11 | No dark theme. No signed-in features (favourites, staff screens). | Stated as pending, not built |

Nothing is broken: no dead links, no console errors, no horizontal overflow at the two widths tested so far (412 px and 1360 px). The weaknesses are of depth and identity, not of function.

## 3. References studied

Opened in a real browser on 28 November 2026 and read for structure. They are references, not templates.

| Reference | What it does well | What to avoid |
|---|---|---|
| Google Arts and Culture | Opens with a question ("Where do you want to explore?"). Groups stories into small themed clusters. Images lead, chrome is quiet. | Depends on a deep image library. Carousels hide content. |
| Kerala Tourism | District and festival structure. Events and destinations as first-level ideas. | No search on the home page. Eight stacked promotional sections. |
| Kerala Art and Heritage Commission | District-wise heritage series, a map explorer as a separate tool. | Navigation built around the organisation, not the visitor. |
| Stories of Kerala Temple | Malayalam used as a real voice. Temples, Theyyam and regional collections as categories. | Capital-letter English navigation, mixed languages in one line, no search. |
| Smithsonian | Not opened. The site showed an automated-visitor check, which was not bypassed. Not used as evidence here. | |

## 4. Proposed direction: "Grove and lamp"

A Kerala temple is laterite and granite below, timber and copper above, lit by rows of oil lamps, and often stands beside a grove. The identity takes two things from that world and nothing decorative: the deep green of the kavu and the warm metal of the lamp.

### Colour

| Token | Value | Use |
|---|---|---|
| Ivory | `#F8F5EE` | Page |
| Shell | `#FFFEFA` | Reading surfaces, cards, forms |
| Sand | `#EEE9DD` | Quiet bands, placeholders |
| Forest | `#1F3D2F` | Brand, primary buttons, links on hover, footer |
| Forest deep | `#142A20` | Pressed state, dark panels |
| Moss | `#E3ECE4` | Tinted backgrounds, selected states |
| Brass | `#8A6A1F` | The one accent: focus ring, active marker, small rules |
| Charcoal | `#1E2421` | Text |
| Slate | `#4A524D` and `#69716B` | Secondary and muted text |
| Line | `#DDD8CA` and `#C5BFAE` | Borders |

Evidence labels keep their own small semantic set (verified, multiple sources, single source, tradition, sources disagree) and are never used as decoration. Laterite red leaves the brand and stays only as the "sources disagree" colour. All text pairs will be checked to at least 4.5 to 1.

### Type

- English headings and long reading: Literata, a sturdy book face made for reading on screens. It replaces Fraunces.
- English interface and body: Source Sans 3.
- Malayalam headings: Noto Serif Malayalam. Malayalam interface and body: Anek Malayalam.
- Malayalam is set about 6% smaller with more line height, because its letters are taller and rounder. Malayalam is never clipped, tracked out or set in capitals.
- The signature element is the **bilingual name**: wherever a place is named, the Malayalam and English names are set together as one lockup, each in its own face, neither as a caption of the other.
- Small capital labels above headings are removed except where they carry real information (a record type, an evidence status).

### Layout

- Left-aligned, on a 12-column grid, 1200 px maximum, text measure under 72 characters.
- The home page is built from sections that differ because their content differs: a search-led opening beside one real photograph, districts as a north-to-south index (Kerala is a long coast, so the order is the geography), deities as a bilingual word index, one large featured record beside a short list, festivals on a twelve-month Malayalam calendar strip with the present month marked, then how to read a record, then contribute.
- Cards are used only for records. Indexes, calendars and explanations are not cards.
- The record page gains a photograph when a licensed one exists, a sticky section list, and a side panel of facts.

### Navigation

Home, Explore (districts, deities, map, traditions), Temples, Festivals, Heritage, Stories, About (method, sources, policies), with search and the language switch always visible and Contribute as a quiet button. On phones: a compact bar with search and a drawer.

### Glass

Used in four places only: the sticky header, the phone drawer backdrop, the caption and credit chip over photographs, and the sticky section bar on record pages. Reading surfaces stay solid. Every glass surface keeps a solid fallback and passes contrast on its worst background.

### Motion

Three durations (120, 200, 320 ms) and one ease-out curve. Motion answers an action: opening a menu, showing suggestions, pressing a button, a photograph settling in once on load. No scroll-triggered fades, no looping animation, transform and opacity only, and all of it off under reduced motion.

### Components

Lucide icons replace the hand-drawn set. One button family, one field family, record card, bilingual name, evidence label, fact list, index list, calendar strip, photo with credit, section list, drawer, suggestion list, skeleton, empty state, error state, notice.

## 5. What will be built, and what will be stated as pending

**To build in this pass:** the design system, header and footer, home, search with suggestions, temple discovery with sorting and paging, the record page, districts, deities (new), festivals, heritage (new), stories (new, drawn from sourced legends and histories in the records, each attributed), traditions, contribution paths, about, methodology and policies, map with list and directions, and licensed photographs where a licence and author can be confirmed.

**Will be shown honestly as not available yet:** favourites and anything that needs sign-in, staff and moderation screens, confirmed festival dates, long-form articles written by people, a full dark theme, privacy and terms text approved by the founder, contact details.

**Will not be done:** invented counts, dates, ratings or reviews; photographs without a confirmed licence; one temple's photograph on another temple's page.

## 6. Design skills

None of the listed skills is installed in this workspace, and their installers were not run. Two were read in full and are applied as principles: Anthropic's frontend-design guidance for visual direction, and Vercel's Web Interface Guidelines as the accessibility and implementation checklist. The others (Impeccable, UI UX Pro Max, Emil Kowalski, Taste, the curated set) were opened only at their front page to check what installing would involve. All need an installer or plugin command, so they were not used.

## 7. Technical constraints

- No sign-in screens exist, so no feature may depend on a signed-in visitor.
- The cloud workspace cannot reach Wikimedia, so photographs are verified through the browser on the founder's PC unless that host is allowed.
- Everything stays on staging. No production change, no deployment.
