#!/usr/bin/env python3
"""Write docs/KSHETRA_SANNIDHI_SOURCE_REGISTRY.md from the research data files.

Input : research/export/source_registry.csv   (written by build_research_import.py)
        research/raw/*.json                   (worker notes: list notes, fetch failures)
        research/leads-round/out/group_*.json and research/media-round/out/*.json   (the same, for the later rounds)
        research/source_codes.json            (stable KS-SRC codes per source)
Output: docs/KSHETRA_SANNIDHI_SOURCE_REGISTRY.md

Run it again after every research import:

    python3 scripts/build_research_import.py
    python3 scripts/build_source_registry_doc.py

Apart from the fixed introduction and section framing below, every line of the
document comes from the data files. The script never adds a source, a count or
a statement about a source that the data does not hold.
"""
from __future__ import annotations
import csv, glob, json, os, re, sys
from collections import Counter
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV_FILE = os.path.join(ROOT, "research", "export", "source_registry.csv")
RAW = os.path.join(ROOT, "research", "raw")
CODES_FILE = os.path.join(ROOT, "research", "source_codes.json")
SITES_FILE = os.path.join(ROOT, "research", "export", "kerala_sites.json")
OUT = os.path.join(ROOT, "docs", "KSHETRA_SANNIDHI_SOURCE_REGISTRY.md")

CATEGORY_LABELS = {
    "official_temple": "Temple and Devaswom websites",
    "devaswom_board": "Devaswom Boards",
    "government": "Government",
    "archaeology_heritage": "Archaeology and heritage bodies",
    "academic": "Academic and scholarly",
    "book": "Books",
    "local_history": "Local history",
    "festival_publication": "Festival publications",
    "news_media": "News media",
    "cultural_institution": "Cultural institutions",
    "encyclopedia": "Encyclopedias (lead only)",
    "map_data": "Map data (lead only)",
    "community": "Community and other websites",
}
CATEGORY_ORDER = list(CATEGORY_LABELS)
RELIABILITY_ORDER = ["high", "medium", "low", "unassessed"]
POLICY_ORDER = ["cite_and_summarise", "open_licence_attribution", "public_domain", "restricted_check_first", "lead_only"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]

INTRO = """\
This registry lists every source that Kshetra Sannidhi research has recorded so far: pages a researcher \
actually opened, and pages seen only in search results that still need to be opened. It is the reference \
for which sources may support a statement on the platform, which may only be used as leads, and what each \
source allows us to do with its content. The lists and counts below are generated from the research data \
files and are not edited by hand.

## How to read this registry

**Reliability** says how far a source can be trusted to support a statement.

| Tier | Meaning | Can it support a public statement? |
|---|---|---|
| `high` | Official, governmental or scholarly: a temple's or Devaswom's own website, a government department, a university or a peer-reviewed publication. | Yes. |
| `medium` | Established press or a reputable secondary source. | Yes. |
| `low` | Useful for finding things: Wikipedia, Wikidata, OpenStreetMap, blogs and listing sites. | No. Lead only. |
| `unassessed` | Not yet assessed, usually because the page was never opened. | No, until it is opened and assessed. |

A high rating describes the kind of publisher. It does not mean every sentence on the page is established \
history. Official and tourism pages often repeat legends and undated claims of antiquity, and those are \
recorded as tradition or attributed to the source.

**Use policy** says what we may do with a source's content.

| Policy | Meaning |
|---|---|
| `cite_and_summarise` | Summarise in our own words and cite. Never copy text or images. |
| `open_licence_attribution` | The source states an open licence. Reuse is allowed with the stated attribution and licence conditions. |
| `public_domain` | Recorded as public domain. Check the basis noted for each source before reusing text at length. |
| `restricted_check_first` | The source states restrictive terms, or its terms could not be read. Do not harvest it. Use it name by name and check the terms, or ask permission, before systematic use. |
| `lead_only` | Use only to discover what to look for. It never supports a statement on its own. |

**Opened** records whether a researcher actually opened the page in a research session. Only opened \
sources are shown on the public source page and only opened sources can be cited as evidence. A source \
that was seen only in a search result is kept in the database as a private lead, with reliability \
`unassessed`, until someone opens it.

Pages were read through an automated tool that returns a model-written digest of the page, not the raw \
text. Titles, publishers, counts taken from long lists and licence wording in this registry therefore \
need a human check against the live page before they are relied on.
"""

LICENSING_FRAME = """\
This section repeats the usage terms that researchers recorded. The first table covers every source \
whose policy is not plain `cite_and_summarise`. The second groups the remaining sources by website. \
Where no terms were captured, that can mean the page states none, or that the reading tool did not return \
the page footer. Nothing in this section is legal advice. Before any text is quoted at length, any image \
is used, or any list is harvested systematically, a person must read the live terms of that source.
"""


def norm_url(u: str | None) -> str | None:
    if not u:
        return None
    u = u.strip()
    return u[:-1].lower() if u.endswith("/") else u.lower()


def source_key(s: dict) -> str:
    # Must match source_key() in build_research_import.py.
    return norm_url(s.get("url")) or ("bib:" + (s.get("bibliographic_reference") or s.get("title") or ""))


def host_of(url: str | None) -> str:
    if not url:
        return ""
    try:
        return urlparse(url.strip()).netloc.lower().removeprefix("www.")
    except ValueError:
        return ""


def cell(text) -> str:
    """Text made safe for one Markdown table cell."""
    if text is None:
        return ""
    t = re.sub(r"\s+", " ", str(text)).strip()
    return t.replace("|", "\\|")


def link(url: str | None) -> str:
    if not url:
        return ""
    h = host_of(url) or "link"
    safe = url.strip().replace(" ", "%20").replace("(", "%28").replace(")", "%29").replace("|", "%7C")
    return f"[{cell(h)}]({safe})"


def yes_no(v: str) -> str:
    return "yes" if str(v).strip().lower() == "true" else "no"


def long_date(iso: str) -> str:
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})$", iso or "")
    if not m:
        return iso
    return f"{int(m.group(3))} {MONTHS[int(m.group(2)) - 1]} {m.group(1)}"


def count_table(title: str, counter: Counter, order: list[str], labels: dict[str, str] | None = None) -> list[str]:
    out = [f"| {title} | Sources |", "|---|---|"]
    keys = [k for k in order if k in counter] + sorted(k for k in counter if k not in order)
    for k in keys:
        label = f"{labels[k]} (`{k}`)" if labels and k in labels else f"`{k}`"
        out.append(f"| {label} | {counter[k]} |")
    return out


def main() -> None:
    if not os.path.exists(CSV_FILE):
        sys.exit(f"missing {CSV_FILE}; run scripts/build_research_import.py first")
    rows = list(csv.DictReader(open(CSV_FILE, encoding="utf-8")))
    if not rows:
        sys.exit("the source registry export is empty")
    rows.sort(key=lambda r: r["code"])

    # Worker notes per source code, and fetch failures, from the raw research files.
    codes = json.load(open(CODES_FILE, encoding="utf-8")) if os.path.exists(CODES_FILE) else {}
    notes: dict[str, dict] = {}
    failures: list[dict] = []
    raw_files: list[str] = []
    dates: list[str] = []
    round_files = [(os.path.basename(p), p) for p in sorted(glob.glob(os.path.join(RAW, "*.json")))]
    for folder, pattern in (("leads-round", "group_*.json"), ("media-round", "*.json")):
        round_files += [(f"{folder}/{os.path.basename(p)}", p)
                        for p in sorted(glob.glob(os.path.join(ROOT, "research", folder, "out", pattern)))]
    for fname, path in round_files:
        data = json.load(open(path, encoding="utf-8"))
        raw_files.append(fname)
        if re.match(r"^\d{4}-\d{2}-\d{2}$", str(data.get("researched_on") or "")):
            dates.append(data["researched_on"])
        for s in data.get("sources", []):
            code = codes.get(source_key(s))
            if not code:
                continue
            n = notes.setdefault(code, {"temple_list_note": None, "bibliographic_reference": None})
            # an opened description wins over an unopened one, as in the importer
            if s.get("temple_list_note") and (n["temple_list_note"] is None or s.get("fetched")):
                n["temple_list_note"] = s["temple_list_note"]
            if s.get("bibliographic_reference") and not n["bibliographic_reference"]:
                n["bibliographic_reference"] = s["bibliographic_reference"]
        for f in data.get("fetch_failures", []) or []:
            if isinstance(f, dict) and (f.get("url") or f.get("reason")):
                failures.append({"url": (f.get("url") or "").strip(), "reason": (f.get("reason") or "").strip(),
                                 "file": fname})

    by_url: dict[str, list[dict]] = {}
    by_host: dict[str, list[dict]] = {}
    for f in failures:
        k = norm_url(f["url"])
        if k and k.startswith("http"):
            by_url.setdefault(k, []).append(f)
            h = host_of(f["url"])
            if h:
                by_host.setdefault(h, []).append(f)

    opened = [r for r in rows if yes_no(r["opened"]) == "yes"]
    unopened = [r for r in rows if yes_no(r["opened"]) == "no"]
    rel = Counter(r["reliability"] for r in rows)
    cat = Counter(r["category"] for r in rows)
    pol = Counter(r["use_policy"] for r in rows)
    lang = Counter(",".join(sorted(x.strip() for x in r["languages"].split(",") if x.strip())) for r in rows)
    rel_opened = Counter(r["reliability"] for r in opened)
    hosts_opened = Counter(host_of(r["url"]) for r in opened if host_of(r["url"]))
    listers = [r for r in rows if yes_no(r["lists_temples"]) == "yes"]

    # which opened sources actually support at least one recorded statement
    cited: set[str] = set()
    if os.path.exists(SITES_FILE):
        for site in json.load(open(SITES_FILE, encoding="utf-8")).get("sites", []):
            for claim in site.get("claims", []):
                for ev in claim.get("evidence", []):
                    if ev.get("source"):
                        cited.add(ev["source"])

    status_date = long_date(max(dates)) if dates else "date not recorded in the research files"

    L: list[str] = []
    w = L.append
    w("# Kshetra Sannidhi: Source Registry")
    w("")
    w("> Generated by `scripts/build_source_registry_doc.py` from `research/export/source_registry.csv` and "
      "the research files of every round (`research/raw/`, `research/leads-round/out/`, `research/media-round/out/`). "
      "Do not edit this file by hand; run the script again after each research import.")
    w("")
    w(f"**Status as of {status_date}** (the latest research date in the data files): {len(rows)} sources "
      f"recorded, {len(opened)} opened by a researcher and {len(unopened)} seen only as leads and not yet opened. "
      f"All entries were compiled with AI assistance and none has been reviewed by a human editor.")
    w("")
    w(INTRO)

    # ------------------------------------------------------------ summary counts
    w("## Summary counts")
    w("")
    w(f"Data files read: {', '.join(f'`{f}`' for f in raw_files) or 'none'}.")
    w("")
    w("| Measure | Sources |")
    w("|---|---|")
    w(f"| Recorded in total | {len(rows)} |")
    w(f"| Opened by a researcher (public, citable) | {len(opened)} |")
    w(f"| Not opened (private leads) | {len(unopened)} |")
    w(f"| Opened and rated high or medium (can support a statement) | {rel_opened['high'] + rel_opened['medium']} |")
    w(f"| Marked as listing temples (discovery lists) | {len(listers)} |")
    if cited:
        n_cited = sum(1 for r in opened if r["code"] in cited)
        w(f"| Opened and cited as evidence for at least one recorded statement | {n_cited} |")
        w(f"| Opened but not yet cited by any statement | {len(opened) - n_cited} |")
    w("")
    L.extend(count_table("Reliability", rel, RELIABILITY_ORDER))
    w("")
    L.extend(count_table("Category", cat, CATEGORY_ORDER, CATEGORY_LABELS))
    w("")
    L.extend(count_table("Use policy", pol, POLICY_ORDER))
    w("")
    L.extend(count_table("Language codes recorded", lang, ["en", "ml"]))
    w("")
    if hosts_opened:
        top = hosts_opened.most_common(8)
        w("Concentration of opened sources by website. A registry that leans on one publisher gives weaker "
          "corroboration than its size suggests, so this is worth watching.")
        w("")
        w("| Website | Opened sources | Share of opened |")
        w("|---|---|---|")
        for h, n in top:
            w(f"| {cell(h)} | {n} | {round(100 * n / len(opened))}% |")
        w("")

    # ------------------------------------------------------------ discovery lists
    w("## Sources that list temples")
    w("")
    w("These are the sources that researchers marked as enumerating temples or sacred places. They are the "
      "starting points for discovery. A name on one of these lists is a lead, not a record. Counts quoted in "
      "the notes were read from long pages through a summarising tool and are approximate.")
    w("")
    for label, group in (("Opened", [r for r in listers if yes_no(r["opened"]) == "yes"]),
                         ("Not yet opened", [r for r in listers if yes_no(r["opened"]) == "no"])):
        if not group:
            continue
        w(f"### {label} ({len(group)})")
        w("")
        w("| Code | Source | Link | Reliability | Use policy | Coverage | What the list holds, as recorded |")
        w("|---|---|---|---|---|---|---|")
        for r in group:
            note = (notes.get(r["code"]) or {}).get("temple_list_note")
            w(f"| {r['code']} | {cell(r['title'])} | {link(r['url'])} | `{r['reliability']}` | `{r['use_policy']}` "
              f"| {cell(r['coverage'])} | {cell(note) or 'No note recorded.'} |")
        w("")
    if not listers:
        w("No source is marked as listing temples yet.")
        w("")

    # ------------------------------------------------------------ full registry
    w("## Full registry by category")
    w("")
    w("Every recorded source, grouped by category and ordered by code. The link text is the website; the "
      "link itself is the exact address recorded.")
    w("")
    cats = [c for c in CATEGORY_ORDER if c in cat] + sorted(c for c in cat if c not in CATEGORY_ORDER)
    for c in cats:
        group = [r for r in rows if r["category"] == c]
        w(f"### {CATEGORY_LABELS.get(c, c)} ({len(group)})")
        w("")
        w("| Code | Title | Publisher | URL | Reliability | Use policy | Language | Opened |")
        w("|---|---|---|---|---|---|---|---|")
        for r in group:
            w(f"| {r['code']} | {cell(r['title'])} | {cell(r['publisher'])} | {link(r['url'])} | `{r['reliability']}` "
              f"| `{r['use_policy']}` | {cell(r['languages'])} | {yes_no(r['opened'])} |")
        w("")

    # ------------------------------------------------------------ could not open
    w("## Sources we could not open")
    w("")
    w(f"{len(unopened)} recorded sources were not opened. They are private leads. The reason is shown where a "
      "researcher recorded a failed attempt for that exact address, or for another page on the same website. "
      "Where no attempt is recorded, the source was usually found in a search result after the hourly page "
      "budget had run out.")
    w("")
    if unopened:
        w("| Code | Title | URL | Category | Reason recorded |")
        w("|---|---|---|---|---|")
        for r in unopened:
            exact = by_url.get(norm_url(r["url"]) or "")
            if exact:
                reason = "; ".join(dict.fromkeys(cell(f["reason"]) for f in exact if f["reason"]))
            else:
                same = by_host.get(host_of(r["url"]), [])
                reasons = list(dict.fromkeys(cell(f["reason"]) for f in same if f["reason"]))
                reason = ("Another page on this website failed: " + "; ".join(reasons[:2])) if reasons else ""
            w(f"| {r['code']} | {cell(r['title'])} | {link(r['url'])} | `{r['category']}` "
              f"| {reason or 'No failed attempt recorded; not opened.'} |")
        w("")

    reg_urls = {norm_url(r["url"]) for r in rows if r["url"]}
    other = [f for f in failures if f["url"] and norm_url(f["url"]) not in reg_urls]
    if other:
        w("### Other pages that failed to open")
        w("")
        w("Researchers also recorded these failed attempts for pages that are not registry entries. They are "
          "kept so that the next researcher does not repeat them blindly, and so that pages blocked only by "
          "the hourly budget can be tried again.")
        w("")
        w("| Address | Reason recorded | Recorded in |")
        w("|---|---|---|")
        seen = set()
        for f in other:
            k = (f["url"], f["reason"])
            if k in seen:
                continue
            seen.add(k)
            addr = link(f["url"]) if f["url"].lower().startswith("http") else cell(f["url"])
            w(f"| {addr} | {cell(f['reason'])} | `{f['file']}` |")
        w("")
        kinds = Counter()
        for f in failures:
            low = f["reason"].lower()
            kinds["Hourly page budget exhausted" if ("budget" in low or "proxy_rejected" in low) else
                  "robots.txt unreachable" if "robots" in low else
                  "Script-rendered page or bot check" if ("javascript" in low or "script" in low or "bot" in low or "anubis" in low) else
                  "Other site error"] += 1
        w("Failed attempts by kind, counted from the reasons recorded:")
        w("")
        w("| Kind | Attempts |")
        w("|---|---|")
        for k, n in kinds.most_common():
            w(f"| {k} | {n} |")
        w("")

    # ------------------------------------------------------------ licensing
    w("## Licensing and usage notes")
    w("")
    w(LICENSING_FRAME)
    special = [r for r in rows if r["use_policy"] != "cite_and_summarise"]
    if special:
        w(f"### Sources with a special use policy ({len(special)})")
        w("")
        w("| Code | Source | Use policy | Opened | Usage terms as recorded |")
        w("|---|---|---|---|---|")
        for r in sorted(special, key=lambda r: (POLICY_ORDER.index(r["use_policy"]) if r["use_policy"] in POLICY_ORDER else 99, r["code"])):
            w(f"| {r['code']} | {cell(r['title'])} | `{r['use_policy']}` | {yes_no(r['opened'])} "
              f"| {cell(r['usage_restrictions']) or 'Nothing recorded.'} |")
        w("")
    plain = [r for r in rows if r["use_policy"] == "cite_and_summarise"]
    if plain:
        nothing = re.compile(r"^\s*(not (stated|checked|noted|captured|recorded)|none( stated)?\b|unknown|n/?a\b|same site as|footer not captured)", re.I)
        sites: dict[str, list[dict]] = {}
        for r in plain:
            sites.setdefault(host_of(r["url"]) or "(no web address)", []).append(r)
        w(f"### Sources to cite and summarise ({len(plain)}), by website")
        w("")
        w("For these sources the working rule is the cautious one: treat the content as all rights reserved, "
          "summarise in our own words, cite the page, and copy no text or image. The last column shows each "
          "distinct wording of terms that a researcher recorded for that website.")
        w("")
        w("| Website | Sources | Codes | Terms as recorded |")
        w("|---|---|---|---|")
        for h in sorted(sites, key=lambda h: (-len(sites[h]), h)):
            grp = sites[h]
            codes_txt = ", ".join(r["code"] for r in grp) if len(grp) <= 6 else \
                ", ".join(r["code"] for r in grp[:6]) + f" and {len(grp) - 6} more"
            terms = list(dict.fromkeys(cell(r["usage_restrictions"]) for r in grp
                                       if r["usage_restrictions"].strip() and not nothing.match(r["usage_restrictions"])))
            blank = sum(1 for r in grp if not r["usage_restrictions"].strip() or nothing.match(r["usage_restrictions"]))
            parts = terms[:4]
            if len(terms) > 4:
                parts.append(f"(and {len(terms) - 4} more wordings in the data file)")
            if blank:
                parts.append(f"No terms captured for {blank} of {len(grp)}.")
            w(f"| {cell(h)} | {len(grp)} | {codes_txt} | {' / '.join(parts)} |")
        w("")
    imgs = [r for r in rows if "commons.wikimedia.org" in (r["url"] or "").lower()]
    if imgs:
        states = ", ".join(f"{r['code']} ({'opened' if yes_no(r['opened']) == 'yes' else 'not opened'})" for r in imgs)
        w(f"Images: the research brief allows an image only from Wikimedia Commons, and only when the file page "
          f"was opened and states an author and a free licence. Wikimedia Commons entries in this registry: {states}.")
        w("")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, "w", encoding="utf-8").write("\n".join(L).rstrip() + "\n")
    print(f"wrote {os.path.relpath(OUT, ROOT)}: {len(rows)} sources ({len(opened)} opened, {len(unopened)} not opened), "
          f"{len(listers)} temple lists, {len(failures)} failed attempts recorded, {len(L)} lines")


if __name__ == "__main__":
    main()
