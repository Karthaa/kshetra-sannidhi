# Kshetra Sannidhi: research and media round, brief for the researcher

Written on 28 November 2026 by the build thread. It follows the founder's brief of the same day, "Additional Research and Multimedia Discovery Initiative". Read all of it before the first search.

Kshetra Sannidhi is a bilingual (Malayalam and English), source-backed knowledge platform about the temples and sacred places of Kerala's 14 districts. Trust is the product. This round looks for two things across the 54 records that already exist:

1. **Gaps**: reliable facts the records do not have yet.
2. **Resources for readers**: videos, documentaries, photographs, archive items, educational articles and official pages that a reader could go on to after reading a temple page. The site will show a small "Explore further" section, and only after a human editor approves each item.

The founder set no target number. "Relevance and reliability matter more." A district file with six careful resources is better than one with sixty weak ones.

## Rules that cannot be bent

These are the founder's, word for word where quoted.

1. **Nothing from memory.** Every fact, title, name, date and address you record must come from a page you opened in this session. A search-result title is a lead, not evidence.
2. **Never fabricate.** "Do not invent transcripts, subtitles, publication dates or creator details." If a page does not state it, the field is `null`.
3. "A YouTube video must not automatically be treated as a verified factual source." **A video is never evidence for a claim in this round.** Videos go in `resources`. Claims are supported only by written, accountable sources, in `new_claims` and `added_evidence`.
4. "Keep video resources separate from factual evidence statements."
5. "Do not present promotional videos as independent historical research." Say what a video is: educational, documentary, promotional, devotional or news. A temple's own channel is official, and it is still not independent.
6. "Do not label a video or claim Verified without appropriate human factual review." Never use the status `verified`. No human has reviewed anything yet.
7. "Do not treat AI-generated summaries as independent evidence." That includes your own summaries, the digest your fetch tool writes, and any AI-narrated video.
8. "Do not download or rehost copyrighted videos without permission." Record addresses only. Do not save video, audio, thumbnails, photographs or scans.
9. "Do not publish sensitive or restricted cultural material without authorisation." Flag it and leave it for a person. See "Sensitive material" below.
10. "Distinguish historical evidence from legends, traditions, opinions and devotional interpretations." Legends are `traditional_account`, worded "According to tradition ...".
11. "Do not simply repeat information already present. Prioritise genuine gaps and useful additions."
12. Wikipedia, Wikidata, OpenStreetMap, travel blogs and listing sites are leads only, exactly as in the first round. `inputs/ROUND1_BRIEF.md` has the full source and status rules. They still apply.
13. Privacy: no private family information, no phone numbers of individuals, no family shrines that an accountable source has not publicly documented.
14. You may write only inside `/mnt/project-files/kshetra-sannidhi/research/media-round/out/`. Change nothing else. You have no access to the database or the website code, and you do not need any.

**An honest limit to state in your notes:** you cannot watch a video. You can read its page: the title, the channel, the description and whatever the provider reports. So record what the page shows and no more, set `content_seen` truthfully, and never describe what happens in a video. A human editor will watch each one before it can appear on the site.

## What you are given

All under `/mnt/project-files/kshetra-sannidhi/research/inputs/`. `/mnt/project-files` is a network folder: put a trailing slash on folder paths, never search the whole folder, and re-read a file about ten seconds after you write it.

| File | What it is |
|---|---|
| `sites_index.csv` | The 54 records: slug, names, district, type, and how many statements, sources and known gaps each has. |
| `sites/<slug>.json` | One record. Its statements (each with a reference such as `C03`, a status and the sources behind it), its festivals and deities, the sources already used, and `known_gaps`: what the first round looked for and could not evidence. **Read this before researching the record.** |
| `source_registry.csv` | All 206 sources already registered, with their codes (`KS-SRC-0001` ...), reliability and whether they were opened. Reuse a source's code when you cite one of these. |
| `ROUND1_BRIEF.md` | The first round's rules for sources, statuses and wording. |
| `ROUND1_FETCH_NOTES.md` | What was learnt about fetching: hosts that could not be reached, list pages that worked, and that the fetch tool returns a digest and not the raw page. |
| `leads.csv` | The 97 unresearched leads. **Not part of this round.** A separate round handles them. |

All existing content is AI-assisted and unreviewed. Treat it as a careful draft and say so if you find an error in it (see `corrections` in the output).

## What to look for

### A. Gaps in each record

Start from `known_gaps`, then look more widely at: history and dated events, architecture and its significance, the deity and subsidiary shrines, festivals and their timing, rituals and customs, legends and local traditions (as traditional accounts), visitor information, protected-monument status, and inscriptions.

Where to look, strongest first: the temple's or Devaswom's own website; government sites (Kerala Tourism, district `*.nic.in` pages, the State Archaeology Department, the Archaeological Survey of India, Census and gazetteer publications); university research, theses and journals; books with a named author and publisher (the Internet Archive holds the Travancore State Manual, the Cochin State Manual, the Malabar gazetteers and the Travancore Archaeological Series); established newspapers; reputable cultural institutions (Sahapedia, IGNCA, the Kerala Council for Historical Research, the Kerala Folklore Academy). Search in Malayalam as well as English.

Two kinds of addition are worth recording:

- A **new statement** the record does not have, with its evidence.
- A **second accountable source** for a statement that has only one (`single_source`). Record it under `added_evidence` with the statement's reference. This is as valuable as a new fact.

Visitor information (timings, dress rules, entry rules) goes out of date. Record it only from the temple's or Devaswom's own page, with the date you opened it, and say in the statement that it is "as stated on the temple's website on that date".

### B. Videos

Search YouTube and the wider web in Malayalam and English for: documentaries, history and architecture explanations, festival recordings, explanations of rituals and art forms, interviews with knowledgeable people, university and institutional lectures, and official temple, Devaswom and government videos.

Prefer, in this order: the temple's or Devaswom's own channel; government bodies (Kerala Tourism, the Information and Public Relations Department, the Archaeology Department, Doordarshan and All India Radio archives); universities and research institutions; established cultural organisations (Sahapedia, IGNCA, the Kerala Folklore Academy, Kerala Kalamandalam); established broadcasters and newspapers; then independent makers whose video clearly names its sources or its speakers.

Leave out, and list under `excluded` with the reason:

- A copy uploaded by someone who is plainly not its maker or rights holder (a broadcaster's programme on a personal channel, for example).
- Slideshows of other people's photographs with a synthetic voice, and anything that appears AI-generated.
- Videos whose main purpose is selling tours, astrology, remedies or donations.
- Videos where you cannot tell from the page that this temple is the subject.
- Sensational "mystery", "miracle" or "secret" framings with no named source.
- Anything that looks filmed where the temple forbids photography. Flag it rather than judging it (see below).

For each video you keep, record exactly what the page or the provider shows:

- `title` as shown, in its own language and script. Do not translate or tidy it.
- `url` and, for YouTube, the 11-character video id.
- `creator_name`: the channel name as shown, and `creator_url`.
- `publisher_name`: the organisation behind the channel, only if the channel or the video states it.
- `published_on`: only if the page shows a date. Otherwise `null`. Never estimate.
- `duration_seconds`: only if shown. Otherwise `null`.
- `language_codes`: the spoken language if the page makes it clear, otherwise `[]`.
- `nature`: `educational`, `documentary`, `promotional`, `devotional`, `news` or `unclassified`. When unsure, `unclassified`.
- `topics`: from the fixed list in the format below.
- `claims_to_check`: factual claims **visible in the title or description** that would need an independent written source (a founding date, an age, a "first" or "oldest", a named builder). Quote them briefly. If none are visible, an empty list.
- `embed_allowed`: `true` or `false` only if the provider says so. For YouTube, the address `https://www.youtube.com/oembed?url=<video address>&format=json` answers with the title and channel when embedding is allowed, and refuses when it is not. If you could not check, `null`.
- `licence` and `rights_note`: what the page states ("Creative Commons Attribution licence (reuse allowed)", "Standard YouTube Licence", or `null`).
- `content_seen`: `"title_and_description"`, `"title_only"` or `"provider_data_only"`.

Aim for at most three or four videos per record, and none at all when nothing good exists. Many smaller records will have none. That is a finding, not a failure: say so in `gaps_remaining`.

### C. Photographs and archive items

Look for historical photographs, drawings, maps, old books and manuscripts that show or describe the site, in: the Internet Archive; Wikimedia Commons (check each file page for author and licence); the British Library's collections; the Archaeological Survey of India; the Kerala State Archives and the State Archaeology Department; Granthappura (gpura.org) and other Kerala digital archives; IGNCA; Sahapedia; university repositories.

Record the address, the title as shown, the holding institution, the date only as the page states it, and the licence or rights statement as the page states it. Do not copy the image. A photograph with no stated rights can still be recorded as an outside link: say `rights_note: "not stated"`.

### D. Educational articles and official pages

A long, sourced article by an institution, or the temple's own history page, is a good "Explore further" item even when the record already cites it. Record it once as a resource. If it is already in `source_registry.csv`, give its `source_code`.

## Sensitive material

Set `sensitivity_flag` and explain, instead of deciding, when a resource: shows the inside of a sanctum or a ritual that the temple restricts; shows a sacred grove, a family shrine or a ritual that a community keeps private; names or shows private individuals in a way they may not have agreed to; shows minors as its subject; shows possession, trance or self-mortification rituals presented for shock; or concerns a living dispute (ownership, entry, custody). Flagged items are kept for an editor and are never shown without a decision.

## Output

Write one file per district: `/mnt/project-files/kshetra-sannidhi/research/media-round/out/<district-in-lowercase>.json`. Save after every record so partial work survives. UTF-8, valid JSON, no comments. Use `null` for anything unknown.

```json
{
  "round": "media-2026-11",
  "district": "Thrissur",
  "researcher": "ai-research-agent",
  "researched_on": "2026-11-28",
  "sources": [
    {
      "ref": "TSR-S1",
      "source_code": null,
      "title": "Page or publication title",
      "publisher": "Organisation or author",
      "url": "https://...",
      "bibliographic_reference": null,
      "language": "en",
      "category": "official_temple | devaswom_board | government | archaeology_heritage | academic | book | local_history | festival_publication | news_media | cultural_institution | encyclopedia | map_data | community",
      "reliability": "high | medium | low | unassessed",
      "reliability_reason": "One sentence.",
      "accessed_on": "2026-11-28",
      "fetched": true,
      "coverage": "Which place it covers",
      "usage_restrictions": "What the site states, or 'not stated'",
      "notes": null
    }
  ],
  "site_findings": [
    {
      "slug": "vadakkunnathan-temple-thrissur",
      "searched": ["what you searched for, in a few words each"],
      "new_claims": [
        {
          "type": "location | deity | history | founding | legend | architecture | inscription | festival | ritual | offering | tradition | administration | heritage_status | visitor_info | other",
          "statement": "One or two plain sentences in English, your own words.",
          "statement_ml": "Your Malayalam translation. It will be labelled machine translation, unreviewed.",
          "status": "multi_source | single_source | traditional_account | disputed | unverified",
          "conflict_note": null,
          "fills_gap": "The known gap this answers, copied from known_gaps, or null",
          "evidence": [
            {"source": "TSR-S1", "locator": "Heading or page", "summary": "What the source says, in your own words.", "supports": true, "quote": null, "quote_lang": null}
          ]
        }
      ],
      "added_evidence": [
        {"claim_ref": "C03", "source": "TSR-S2", "locator": "Heading or page", "summary": "What this source says.", "supports": true}
      ],
      "corrections": [
        {"claim_ref": "C05", "problem": "What looks wrong in the existing statement, and which source shows it.", "source": "TSR-S2"}
      ],
      "resources": [
        {
          "kind": "video | article | photograph | archive | official | other",
          "url": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
          "provider": "youtube | vimeo | internet_archive | wikimedia_commons | web",
          "provider_ref": "XXXXXXXXXXX",
          "title": "Exactly as shown",
          "title_language": "ml",
          "creator_name": "Channel or author as shown",
          "creator_url": "https://...",
          "publisher_name": null,
          "publisher_type": "temple_or_devaswom | government | university | cultural_institution | news_media | independent_creator | commercial | unknown",
          "published_on": null,
          "published_precision": "day | month | year",
          "language_codes": ["ml"],
          "duration_seconds": null,
          "nature": "educational | documentary | promotional | devotional | news | unclassified",
          "topics": ["history", "architecture", "deity", "festival", "ritual", "legend", "art_form", "visitor_information", "conservation", "inscription", "interview", "general"],
          "relevance": "main_subject | covers_in_part",
          "why_useful": "One sentence for the editor: what a reader would get from it.",
          "claims_to_check": ["Claim visible in the title or description that needs a written source"],
          "embed_allowed": null,
          "licence": null,
          "rights_note": "What the page states about reuse, or 'not stated'",
          "source_code": null,
          "content_seen": "title_and_description | title_only | provider_data_only",
          "sensitivity_flag": null,
          "checked_on": "2026-11-28"
        }
      ],
      "gaps_remaining": ["What you looked for and still could not evidence"],
      "notes": "Fetch failures, doubts, leads for the next researcher"
    }
  ],
  "excluded": [
    {"url": "https://...", "title": "As shown", "slug": "the record it was considered for", "reason": "Why it was left out"}
  ],
  "fetch_failures": [{"url": "https://...", "reason": "robots | timeout | 403"}],
  "worker_notes": "A short, honest account of coverage, gaps and anything surprising"
}
```

Rules for the file:

- `ref` values are unique in the file and start with a short district prefix. Every `source` used anywhere must exist in `sources`. When the source is already registered, also give its `source_code`.
- A resource's `topics` come only from the list shown. `kind`, `provider`, `publisher_type`, `nature` and `relevance` take only the values shown.
- One resource may serve several records. Record it under the record it serves best and name the others in `also_relevant_to: ["slug", ...]`.
- Before you finish a district, check the file with `python3 -c "import json;json.load(open(PATH))"`.

## Order of work

Work one district at a time, from Thiruvananthapuram north to Kasaragod, as in `sites_index.csv`. Within a district, begin with the record that has the most `known_gaps`. If time or fetch limits bite, it is better to finish the well-documented temple of every district than to finish three districts completely: say which you did.

## The coverage report

When the round ends, or whenever you stop, write `/mnt/project-files/kshetra-sannidhi/research/media-round/out/COVERAGE_REPORT.md` with, as numbers and then lists:

- Temples researched (and which were not reached).
- New reliable sources discovered.
- Relevant videos found.
- Useful photographs and archival resources found.
- Information gaps identified, and those that remain.
- Resources awaiting editorial review. That is every resource you recorded: none is approved.
- Resources excluded, and why.
- What you could not do: hosts that refused, things you could not confirm, and the fact that no video has been watched.

Report only what the files contain. Count from the files, do not estimate.

## How the results are used

The build thread imports each district file into the staging database. Statements and sources go through the same mechanical checks as the first round. Every resource arrives as **pending** and stays invisible to the public until a human editor approves it in the editor's desk, with a recorded reason. Nothing you write is published as it stands.
