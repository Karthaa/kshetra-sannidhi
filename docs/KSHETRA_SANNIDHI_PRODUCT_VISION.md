# Kshetra Sannidhi: Product Vision

Status as of 28 November 2026. This document states what the product is for, who it serves, what it will and will not do, and how success is judged. It reflects the founder's master brief and the choices recorded in `FOUNDER_DECISIONS.md`. Where something is a proposal rather than a decision, it says so.

## 1. In one paragraph

Kshetra Sannidhi is a knowledge platform for temples and sacred places, starting with Kerala. Its purpose is to help people discover these places, understand them, and preserve what is known about them. What sets it apart is honesty about evidence: every statement shows where it came from and how well it is supported, tradition is recorded as tradition, and disagreement between sources is kept visible. Malayalam and English are both first-class. The working tagline is "Discover. Understand. Preserve."

## 2. The problem

Information about Kerala's temples is abundant and unreliable at the same time.

- It is scattered across Devaswom Board sites, government tourism pages, district websites, newspapers, books, theses and community memory.
- Popular sources repeat each other. A date or a founder appears on twenty pages and traces back to one unsourced sentence.
- Legend and history are mixed without labels. A reader cannot tell which is which.
- Small temples, kavus, sarpa kavus, madappuras, cave shrines and family shrines are barely documented online, and what exists is often in Malayalam only.
- Malayalam names are transliterated inconsistently, so the same temple appears under several spellings and different temples appear under the same one.
- Nobody publishes how complete their coverage is, so lists look authoritative when they are partial.

## 3. Who it is for

| Person | What they need | What the product gives them |
|---|---|---|
| A devotee or family planning a visit | To find a temple, know what it is, when its festivals fall, and whether what they read is dependable | A clear record with labelled statements, festival timing quoted as the source gives it, and a link to the source |
| A Malayali at home or abroad | To read about the places of their own region in Malayalam | A full Malayalam interface, Malayalam names as written in sources, and translations that are marked as such |
| A student, researcher or journalist | Citable facts with provenance | Every statement has evidence rows, a source code, a reliability rating and a locator |
| A heritage enthusiast or traveller | To explore by district, deity, type or tradition | Search, filters and collections that are plain filters over the record |
| A temple committee or local historian | To correct or add what they know | A contribution route that goes to moderation and never edits a record directly |
| An editor or reviewer (staff) | To check records efficiently and leave a trail | A staged pipeline, review records and an audit log (specified; the screens are not built yet) |

## 4. Principles

1. **Sources before statements.** Nothing is recorded from memory.
2. **Statement-level provenance.** A site is an identity; each fact about it stands on its own evidence.
3. **Tradition is labelled as tradition.** Origin stories are valued and recorded, and never presented as established history.
4. **Disagreement is kept.** Conflicting accounts sit side by side with a note on how they differ.
5. **People decide, software assists.** AI can find, read and summarise. It cannot mark anything verified and cannot publish.
6. **Original language is preserved.** Text is stored as found, with the language recorded. Translations sit beside it and say whether a person or a machine made them.
7. **Honest coverage.** The product publishes how many records it holds at each stage, district by district, and does not claim to list every temple.
8. **Respect.** Private and family shrines are not published without authorisation. Sacred places are described with care and without sensationalism.
9. **Rights.** Summaries are written in our own words with a reference. Images appear only with a recorded author and licence.
10. **Built to last.** A sound data model and security model come before volume and before visual flourish.

## 5. What the product is, at each layer

- **A record.** A normalised database in which sites, names, locations, deities, festivals, statements, evidence and sources are separate things that can each be corrected.
- **A reading experience.** A fast, calm, bilingual website: search first, record pages that show their working, and browsing by district, festival and tradition.
- **A research pipeline.** A written methodology, a source registry with reliability ratings, and stages that a record passes through with named human sign-off.
- **A contribution loop.** Corrections and local knowledge come in, are moderated, and become statements with evidence.

## 6. Scope

### In the first phase (Kerala)

- All 14 districts, with a first pass of well-evidenced sites in each and a queue of candidates behind them.
- Temples, temple complexes, kavus and sacred groves, shrines and madappuras, and cave and rock-cut shrines.
- Names in English and Malayalam, location with a stated accuracy, presiding and other deities, managing body, festivals, rituals and offerings, history, architecture, inscriptions and heritage status, each as sourced statements.
- Search in both scripts, filters, district coverage, a festival listing grouped by Malayalam month, and a source registry open to readers.
- An optional map as a secondary way to browse.

### Deliberately later

- Other states. The model already carries state and district, and languages beyond Malayalam and English are present but inactive.
- An Android app on the same backend (proposed: Expo, sharing types with the web app).
- Staff screens for research, review and publishing. They are specified in the UX Specification and not built.
- Community accounts, saved places and itineraries.
- Pooja timings, bookings, donations and live darshan. These change often, carry liability, and belong to the temples.

### Out of scope

- Publishing anything that has not passed human review, outside a clearly labelled research preview.
- An autonomous system that publishes religious or historical claims.
- Any claim of complete coverage.

## 7. What exists today

A prototype on the staging database: the full data model with security rules, a bilingual website of eleven page types, and a first set of source-supported Kerala records compiled by AI research workers under a strict brief. Every record is marked as awaiting human review. The exact counts and what was tested are in `KSHETRA_SANNIDHI_SPRINT_STATUS.md`.

A prototype is not a product. The gaps that matter most are listed in section 9.

## 8. How success is judged

Proposed measures, to be confirmed by the founder. None of them rewards volume without evidence.

| Measure | Why it matters |
|---|---|
| Share of published statements with at least two independent accountable sources | Depth of evidence |
| Share of records that a human has reviewed | The pipeline is moving, not just filling |
| Median time from a correction arriving to a decision | The contribution loop works |
| Districts with at least five human-reviewed records, including one non-mainstream site | Breadth without neglecting small places |
| Share of records with a Malayalam name seen in a source | Malayalam is real, not decorative |
| Errors found after publication, per hundred records | Trust is holding |
| Readers who open evidence on a record page | People value the working, which is the product's bet |

## 9. Risks to the vision

1. **Volume pressure.** Counting records rather than evidence would destroy the reason to exist.
2. **No human review capacity.** Without reviewers and a Malayalam editor, everything stays "awaiting review" and nothing can honestly be published.
3. **Licensing mistakes** baked in early, especially images and lists whose terms forbid harvesting.
4. **Religious and community sensitivity.** Presenting belief as fact, or fact as mere belief, or publishing a private shrine.
5. **Machine-read sources.** The research tool returns a digest of each page, so spellings, dates and Malayalam strings can be wrong until a person checks the live page.
6. **Platform dependence** on young delivery tooling.
7. **The name.** It is built from common words and has had only a shallow check.
8. **Single-founder dependency** for every approval.

## 10. Roadmap sketch

A proposal for discussion, not a commitment.

1. **Now.** Founder review of the prototype. Appoint reviewers and a Malayalam editor. Put the code in GitHub and choose a host.
2. **Next.** Build the staff review screens. Human-review the first records and publish the first genuinely reviewed set. Add rate limiting and abuse protection to contributions. Confirm image rights and add the first licensed images.
3. **Then.** Complete a first pass of all 14 districts, work through Devaswom Board lists with permission, and deepen kavus and under-documented sites with local sources and field verification.
4. **Later.** Android app, public accounts, other states.
