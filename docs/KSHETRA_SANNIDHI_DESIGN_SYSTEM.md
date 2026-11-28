# Kshetra Sannidhi design system

Status: Phase 1A, 28 November 2026. This describes what is built in `apps/web`, not an intention.
The source of truth is `apps/web/src/app/globals.css` (tokens and component classes) and the components in `apps/web/src/components`.

The system follows the founder's master prompt of 28 November 2026. Where this document and that prompt differ, the prompt wins and this document should be corrected.

## 1. Principles

1. Editorial, not dashboard. Left-aligned text, generous line height, one idea per band.
2. Evidence is part of the design. Every statement carries a label, and the label is never decoration.
3. Photographs are real, licensed and credited, or they are absent. There is no generated or stock imagery of a real place.
4. Malayalam and English have equal standing. Nothing is forced into capitals or letter-spaced in Malayalam.
5. Accessibility and speed come before effects.

## 2. Colour: "Grove and lamp"

| Token | Value | Name | Use |
|---|---|---|---|
| `--color-page` | `#F8F5EE` | Ivory | The page |
| `--color-surface` | `#FFFEFA` | Shell | Reading surfaces, forms, cards |
| `--color-sunken` | `#EEE9DD` | Sand | Quiet bands, placeholders |
| `--color-brand` | `#1F3D2F` | Forest | Primary buttons, links on hover, the contribution band |
| `--color-brand-deep` | `#142A20` | Deep forest | Footer, pressed states |
| `--color-brand-soft` | `#E3ECE4` | Moss | Selected states, the Verified label |
| `--color-accent` | `#8A6A1F` | Brass | Small labels and marks on ivory and shell |
| `--color-accent-bright` | `#B9963F` | Brass, bright | Rules and marks only, never text |
| `--color-ink` | `#1E2421` | Charcoal | Body text and headings |
| `--color-ink-soft` | `#4A524D` | Slate | Secondary text |
| `--color-ink-mute` | `#69716B` | Muted slate | Captions and hints, on ivory and shell only |
| `--color-line` | `#DDD8CA` | Border | Hairlines |
| `--color-line-strong` | `#C5BFAE` | Strong border | Form controls |
| `--color-st-disputed` | `#96341A` | Laterite red | Only for "Sources differ" and form errors |

### Contrast rule

Measured contrast ratios for small text:

| Text colour | on Ivory | on Shell | on Sand | on Moss |
|---|---|---|---|---|
| Brass `#8A6A1F` | 4.63 | 5.00 | 4.17 | 4.18 |
| Muted slate `#69716B` | 4.62 | 4.98 | 4.15 | 4.16 |
| Slate `#4A524D` | 7.40 | 7.99 | 6.65 | 6.67 |

Brass and muted slate pass WCAG AA (4.5:1) on ivory and shell and fail on sand and moss. So inside any sand, moss or brass-tint surface the two tokens are swapped for slate automatically. This is done once in `globals.css` (the `@layer base` rule that matches `bg-sunken`, `bg-brand-soft` and `bg-accent-soft`), so a component does not have to remember it. A surface coloured through a state variant (for example `has-[:checked]:bg-brand-soft`) is not matched by that rule: use `text-ink-soft` there.

Text over a photograph sits on the dark glass chip (`.glass-dark`, deep forest at 78% with blur) and uses the full light colour, never the muted one.

## 3. Type

| Role | English | Malayalam |
|---|---|---|
| Headings (`font-display`) | Literata | Noto Serif Malayalam |
| Text and interface (`font-sans`) | Source Sans 3 | Anek Malayalam |

- Running text is kept to about 68 characters, inside the 72-character limit (`.measure`).
- Headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`.
- Long names break inside the word when they must (`overflow-wrap: break-word`), which keeps narrow phones from scrolling sideways.
- Nothing is set in forced capitals or letter-spaced, in either language. The small "kicker" label is sentence case in brass.
- Every piece of text in the other language carries a `lang` attribute, so screen readers and fonts switch correctly.

## 4. Layout

- 12-column grid, content width 1200 px (`.container-page`), 1.25rem side gutter on phones (about 21 px, because the root size is 17 px).
- Checked at nine widths: 320, 360, 375, 390, 430, 768, 1024, 1280 and 1440 px. No page may scroll sideways at any of them (`e2e/widths.spec.ts`). The test waits until every part of the page is in place before it measures (`settled` in `e2e/helpers.ts`): a list that depends on the address is sent after the rest of its page and appears about a third of a second later.
- Page numbers under a long list (`Pagination.tsx`): below 768 px the row shows the first, the current and the last page between two arrow buttons, which fits a 320 px screen on one line with 44 px targets. From 768 px it adds the current page's two neighbours and the words for previous and next. Each run of pages left out is marked once with an ellipsis. The Malayalam words are long, which is why the full row waits for 768 px.
- The full navigation appears from 72rem; below that a drawer is used. There is no permanent bottom navigation bar.
- Radius: 0.5rem controls, 0.75rem cards, 1.125rem photographs and panels.

## 5. Glass and motion

Glass (translucent blur) is allowed in four places only: the sticky header, the drawer backdrop, photograph credit and caption chips, and the sticky section navigation on a record. Everything else is a solid surface.

Motion uses three durations and one curve: 120 ms (hover, press), 200 ms (panels, disclosure), 320 ms (photographs settling). `prefers-reduced-motion` turns transitions off.

## 6. Evidence labels

Four labels, exactly as locked by the founder, plus one marker.

| Label | Shown for (database `claim_status`) | Colour |
|---|---|---|
| Verified | `verified` (set only by a human reviewer) | Forest on moss |
| Source documented | `multi_source`, `single_source`, `traditional_account` | Slate on sand, with the number of supporting sources |
| Community submitted | `community_contributed` | Slate on brass tint |
| Sources differ | `disputed` | Laterite red on its tint |

A statement that is a tradition, belief or legend is shown as "Source documented" with a separate outlined marker, "Tradition or belief" (founder's decision, 28 November 2026). The label says a source records the tradition, not that the tradition is a historical fact.

Rules:
- "Source documented" is not independent verification, and the legend on each page says so.
- No label implies endorsement by a government body, a religious institution or a temple board.
- Nothing produced with AI assistance is ever labelled Verified.

Code: `components/StatusChip.tsx` (`evidenceLabel`, `isTradition`, `StatusChip`, `StatusLegend`).

## 7. Photographs

- Source: Wikimedia Commons only, for now. Each photograph is stored with its author, licence, licence link and file page, and a written description for screen readers.
- Licence allow-list: CC0, Public domain, CC BY and CC BY-SA. Anything else is dropped by the importer.
- Every photograph is shown with its credit: a chip on the picture where it is large, a line of text under it on a card, and a full caption (author, licence, link to the file page) on the record page.
- Until an editor approves a photograph, the record page says how it was matched to the place and that an editor has not confirmed it.
- The opening picture of the home page is chosen only from a list of photographs looked at and found suitable (`app_settings.home_hero_sites`).
- Photographs that raise a question of respect are held back with a written reason (see `IMAGE_HOLD` in `scripts/build_research_import.py`).
- If a photograph cannot be loaded, a quiet mark is shown in its place (`components/PhotoImage.tsx`).

## 8. Components

| Component | File | Notes |
|---|---|---|
| Header, drawer, navigation | `SiteHeader.tsx`, `HeaderNav.tsx`, `LanguageSwitch.tsx` | Home, Explore, Temples, Festivals, Heritage, Stories, About; search, language switch, Contribute |
| Search with suggestions | `SearchCombobox.tsx`, `SearchLauncher.tsx` | A combobox with a listbox of suggestions; submits to the temple list |
| Featured card | `RecordCard` in `RecordCard.tsx` | Photograph-led, used on district, deity and heritage pages |
| Result row | `ResultRow` in `RecordCard.tsx` | Compact and information-rich, used in search results |
| Short row | `RecordRow` in `RecordCard.tsx` | Used in lists beside a feature |
| Evidence chip and legend | `StatusChip.tsx` | See section 6 |
| Statement with evidence | `Claim.tsx`, `StatementList.tsx` | The statement, its label, its sources on request |
| Photograph | `Photo.tsx`, `PhotoImage.tsx` | Responsive Wikimedia sizes, credit chip, fallback |
| Section navigation | `SectionNav.tsx` | Sticky on a record; fades at its end when it scrolls sideways |
| Month strip | `MonthStrip.tsx` | The twelve Malayalam months, at most six to a row |

## 9. Accessibility

- Target: WCAG 2.2 AA. Checked automatically with axe on 17 page types in both languages, on desktop and phone (`e2e/a11y.spec.ts`). Automated checks find only part of what matters; a person using a screen reader and a keyboard has not yet tested the site.
- One `h1` per page, a skip link, visible focus rings, 44 px minimum touch targets.
- A control's visible text is always part of its accessible name.
- Form fields have their own exact labels (`label for`), not a wrapping label that reads the options aloud.

## 10. What is not built yet

Dark mode, a print style, a Malayalam wordmark for the logo, illustrations, and the editor workspace components. See `KSHETRA_SANNIDHI_SPRINT_STATUS.md` for the full list.

## 11. Logo

Chosen by the founder on 28 November 2026 from three concepts: "Sannidhi", a two-tier Kerala roof on two pillars with a standing lamp lit between them. The roof opens in a small gable over the flame.

| Item | Rule |
|---|---|
| Files | `brand/logo/svg`: horizontal, small horizontal, stacked, symbol, compact symbol, icon tiles, maskable icon and favicon, each in colour, reverse, forest, white and black |
| Source | `brand/source/shapes.py` holds the geometry, `brand.py` writes every file, `wordmark.py` outlines the name. Change the drawing there, never by hand in one file |
| Colours | Forest `#1F3D2F` for roof, pillars and name. Brass, bright `#B9963F` for the lamp only. Inverse `#F4F0E6` for roof and name on dark grounds. Black and white only in the single-colour files |
| Wordmark | "Kshetra Sannidhi" in Literata, weight 560, optical size 48, tracking +0.01 em, converted to outlines in the files |
| Cuts | Full symbol above 40 px. Compact cut from 40 px down to 32 px (this is the one in the site header). Favicon cut below 32 px |
| Smallest sizes | Horizontal logo 40 px high, small horizontal 24 px, stacked 96 px |
| Clear space | The height of the capital K on every side |
| Never | Stretch, tilt, recolour, add effects, or add a line of text under the name. On photographs use the white version |

In the site: the header and footer use the `BrandMark` component with the name as live text, so the Malayalam name shows in Malayalam. `src/app/icon.svg` is the favicon cut. `node scripts/make-icons.mjs public/icons src/app` (from `apps/web`) renders the PNG icons from `brand/logo/svg`.

Not done: no search for similar logos or registered marks, no review by anyone with knowledge of temple architecture, and no Malayalam wordmark.

