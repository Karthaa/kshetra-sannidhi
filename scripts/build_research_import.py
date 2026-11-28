#!/usr/bin/env python3
"""Turn raw research files into an idempotent SQL import for STAGING.

Input : research/raw/*.json (written by research workers, see research/RESEARCH_BRIEF.md)
Output: db/seed/research_import.sql      full replace of AI-imported research content
        research/export/*.json, *.csv    exportable datasets
        research/export/import_report.md what was downgraded, dropped or flagged

Rules enforced mechanically here, whatever the worker wrote:
  * no claim may arrive as "verified" (that status belongs to human reviewers);
  * evidence that cites a source nobody opened is dropped;
  * "multi_source" needs two accountable sources from different publishers (two pages of
    one website are one voice), "single_source" needs one, otherwise the claim is downgraded;
  * records on the HOLD list stay in research and are not shown to visitors;
  * a site is "source_supported" only if at least one publishable claim survives.
Every imported row is marked origin = ai_assisted and review = unreviewed.
"""
from __future__ import annotations
import csv, glob, json, os, re, sys, uuid
from urllib.parse import urlparse
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "research", "raw")
EXPORT = os.path.join(ROOT, "research", "export")
OUT_SQL = os.path.join(ROOT, "db", "seed", "research_import.sql")
CODES_FILE = os.path.join(ROOT, "research", "source_codes.json")
NS = uuid.UUID("6b0d1c1e-5f0a-4f6e-9d55-4b8a3c2f7a10")  # fixed namespace: stable ids across runs

DISTRICTS = ["Thiruvananthapuram", "Kollam", "Pathanamthitta", "Alappuzha", "Kottayam", "Idukki", "Ernakulam",
             "Thrissur", "Palakkad", "Malappuram", "Kozhikode", "Wayanad", "Kannur", "Kasaragod"]
SITE_TYPES = {"temple", "kavu", "shrine", "cave_temple", "temple_complex", "family_temple", "other"}
CLAIM_TYPES = ["location", "deity", "history", "founding", "legend", "architecture", "inscription", "festival",
               "ritual", "offering", "tradition", "administration", "heritage_status", "visitor_info", "other"]
SOURCE_CATEGORIES = {"official_temple", "devaswom_board", "government", "archaeology_heritage", "academic", "book",
                     "local_history", "festival_publication", "cultural_institution", "news_media", "encyclopedia",
                     "map_data", "community"}
PUBLIC_STATUSES = {"multi_source", "single_source", "traditional_account", "disputed"}
ALLOWED_STATUSES = PUBLIC_STATUSES | {"unverified"}
LANGS = {"en", "ml", "sa", "hi", "ta", "kn", "te", "mr", "bn", "gu"}

# Canonical deity vocabulary. Malayalam labels are reference vocabulary drafted by the
# build assistant, stored as unreviewed. Site-specific names always come from sources.
DEITY_SYNONYMS = {"ganapathi": "Ganesha", "ganapathy": "Ganesha", "ganapati": "Ganesha", "siva": "Shiva",
                  "bhagavathi": "Bhagavathy", "bhagavati": "Bhagavathy", "parvati": "Parvathy",
                  "naga deities": "Serpent deities", "nagas": "Serpent deities", "ayyappan": "Ayyappa",
                  "subramanya": "Subrahmanya", "subramanian": "Subrahmanya", "murugan": "Subrahmanya",
                  "mahavishnu": "Vishnu", "maha vishnu": "Vishnu", "sree krishna": "Krishna", "sri krishna": "Krishna",
                  "sree rama": "Rama", "sri rama": "Rama", "devi": "Bhagavathy", "sasthavu": "Sastha",
                  "dharma sastha": "Sastha", "narasimha": "Narasimha", "mahadeva": "Shiva"}
# Named forms that sources use for a deity at one site. Kept deliberately short:
# only identifications that the sources themselves state.
DEITY_FORMS = {"ananthapadmanabha swamy": "Vishnu", "ananthapadmanabha": "Vishnu",
               "padmanabha": "Vishnu", "padmanabhaswamy": "Vishnu", "padmanabha swamy": "Vishnu"}
DEITY_ML = {"Shiva": "ശിവൻ", "Vishnu": "വിഷ്ണു", "Krishna": "ശ്രീകൃഷ്ണൻ", "Bhadrakali": "ഭദ്രകാളി",
            "Bhagavathy": "ഭഗവതി", "Durga": "ദുർഗ്ഗ", "Ganesha": "ഗണപതി", "Sastha": "ശാസ്താവ്",
            "Nagaraja": "നാഗരാജാവ്", "Muthappan": "മുത്തപ്പൻ", "Parvathy": "പാർവതി",
            "Subrahmanya": "സുബ്രഹ്മണ്യൻ", "Ayyappa": "അയ്യപ്പൻ", "Rama": "ശ്രീരാമൻ", "Hanuman": "ഹനുമാൻ",
            "Brahma": "ബ്രഹ്മാവ്", "Serpent deities": "നാഗദൈവങ്ങൾ", "Narasimha": "നരസിംഹം",
            "Mahavira": "മഹാവീരൻ", "Parshvanatha": "പാർശ്വനാഥൻ", "Lakshmi": "ലക്ഷ്മി", "Saraswathi": "സരസ്വതി"}

report: list[str] = []
def note(msg: str) -> None:
    report.append(msg)

def uid(*parts: str) -> str:
    return str(uuid.uuid5(NS, "|".join(parts)))

def q(v) -> str:
    """SQL literal."""
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"

def qj(obj) -> str:
    return q(json.dumps(obj, ensure_ascii=False)) + "::jsonb"

def qarr(items) -> str:
    if not items:
        return "'{}'::text[]"
    return "array[" + ", ".join(q(i) for i in items) + "]::text[]"

def slugify(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[’'`]", "", s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return re.sub(r"-{2,}", "-", s)[:90].strip("-") or "site"

def norm_url(u: str | None) -> str | None:
    if not u:
        return None
    u = u.strip()
    return u[:-1].lower() if u.endswith("/") else u.lower()

def clean(s):
    if s is None:
        return None
    s = str(s).strip()
    return s or None

# ---------------------------------------------------------------- load raw files
# site_images.json is not a research group: it is merged by slug further down.
IMAGES_FILE = os.path.join(RAW, "site_images.json")
files = sorted(f for f in glob.glob(os.path.join(RAW, "*.json")) if os.path.abspath(f) != os.path.abspath(IMAGES_FILE))
if not files:
    sys.exit("no raw research files found")

sources: dict[str, dict] = {}          # key -> merged source
ref_to_key: dict[tuple[str, str], str] = {}  # (file, ref) -> key

def source_key(s: dict) -> str:
    return norm_url(s.get("url")) or ("bib:" + (s.get("bibliographic_reference") or s.get("title") or ""))

def add_source(fname: str, s: dict) -> None:
    key = source_key(s)
    ref_to_key[(fname, s["ref"])] = key
    cat = s.get("category") or "community"
    if cat not in SOURCE_CATEGORIES:
        note(f"source {s['ref']}: unknown category '{cat}' stored as community")
        cat = "community"
    rel = s.get("reliability") if s.get("reliability") in {"high", "medium", "low", "unassessed"} else "unassessed"
    fetched = bool(s.get("fetched"))
    policy = s.get("use_policy")
    if policy == "cite_and_summarize":
        policy = "cite_and_summarise"
    if policy not in {"cite_and_summarise", "lead_only", "open_licence_attribution", "public_domain", "restricted_check_first"}:
        policy = "lead_only" if (rel == "low" or cat in {"encyclopedia", "map_data"}) else "cite_and_summarise"
    langs = [l.strip() for l in re.split(r"[,/ ]+", s.get("language") or "en") if l.strip() in LANGS] or ["en"]
    new = {
        "key": key, "title": clean(s.get("title")) or "Untitled source", "publisher": clean(s.get("publisher")),
        "url": clean(s.get("url")), "bibliographic_reference": clean(s.get("bibliographic_reference")),
        "language_codes": langs, "category": cat, "reliability": rel,
        "reliability_reason": clean(s.get("reliability_reason")), "use_policy": policy,
        "usage_restrictions": clean(s.get("usage_restrictions")), "coverage": clean(s.get("coverage")),
        "accessed_on": clean(s.get("accessed_on")), "was_fetched": fetched,
        "lists_temples": bool(s.get("lists_temples")), "temple_list_note": clean(s.get("temple_list_note")),
        "research_notes": clean(s.get("notes")), "seen_in": [fname], "text_from": fname,
    }
    old = sources.get(key)
    if old is None:
        sources[key] = new
        return
    # merge: a fetched description wins over an unfetched one; keep the richer notes
    if new["was_fetched"] and not old["was_fetched"]:
        new["seen_in"] = old["seen_in"] + [fname]
        if old["lists_temples"]:
            new["lists_temples"], new["temple_list_note"] = True, old["temple_list_note"]
        sources[key] = new
    else:
        old["seen_in"].append(fname)
        if new["lists_temples"] and not old["lists_temples"]:
            old["lists_temples"], old["temple_list_note"] = True, new["temple_list_note"]
        if new["research_notes"] and new["research_notes"] != old["research_notes"]:
            old["research_notes"] = ((old["research_notes"] or "") + " | " + new["research_notes"]).strip(" |")

raw = {}
for path in files:
    fname = os.path.basename(path)
    data = json.load(open(path, encoding="utf-8"))
    raw[fname] = data
    for s in data.get("sources", []):
        add_source(fname, s)

# stable public codes for sources, kept in a small append-only file
codes: dict[str, str] = json.load(open(CODES_FILE)) if os.path.exists(CODES_FILE) else {}
next_n = max([int(c.split("-")[-1]) for c in codes.values()] or [0]) + 1
for key in sorted(sources):
    if key not in codes:
        codes[key] = f"KS-SRC-{next_n:04d}"
        next_n += 1
json.dump(codes, open(CODES_FILE, "w"), indent=1, ensure_ascii=False, sort_keys=True)
for key, s in sources.items():
    s["code"] = codes[key]
    s["id"] = uid("source", key)

def accountable(key: str) -> bool:
    s = sources[key]
    return s["was_fetched"] and s["reliability"] in {"high", "medium"} and s["use_policy"] != "lead_only"

# Independence. Two pages from one publisher are one voice, so "multi_source" is counted by
# publisher and not by page. Hosts grouped below are treated as one publisher because the
# researchers found the text on one to be derived from the other.
PUBLISHER_FAMILIES = [{"keralatourism.org", "incredibleindia.gov.in", "incredibleindia.org"}]

def publisher_of(key: str) -> str:
    url = sources[key].get("url")
    if not url:
        return key
    host = urlparse(url).netloc.lower()
    host = host[4:] if host.startswith("www.") else host
    for fam in PUBLISHER_FAMILIES:
        if host in fam:
            return sorted(fam)[0]
    return host or key

# Records held back from the preview until a person decides. They stay in the research
# pipeline (status in_research), which visitors cannot see.
HOLD = {
    "kaliyattakkavu-moonniyur-thalappara":
        "Held for a human decision: sources describe this shrine as privately owned and report an ownership "
        "dispute. Not shown to visitors until an editor decides whether and how it may be published.",
}

# Photographs come from Wikimedia Commons only, and only with a recorded author and an open licence.
# "No licence, no image" is also enforced by the database.
OPEN_LICENCE = re.compile(r"^(CC0|Public domain|CC BY(-SA)? [1-4]\.0)$")

# Malayalam calendar months, 1 = Chingam to 12 = Karkidakam, in the spellings the sources use.
# A month is stored for a festival only when the source's own timing wording names it.
# Nothing is worked out from Gregorian months, stars or the festival's name.
ML_MONTHS = [
    ("Chingam", r"ch?ing[au]m"), ("Kanni", r"\bkanni\b"), ("Thulam", r"th?ulam"),
    ("Vrischikam", r"vr[iu]s+h?ch?[iu]k+[ah]?m"), ("Dhanu", r"\bdhanu"), ("Makaram", r"\bmakara"),
    ("Kumbham", r"kumbh?am"), ("Meenam", r"\bmeenam|\bminam"), ("Medam", r"\bmed[ah]+m"),
    ("Edavam", r"\b[ei]dava"), ("Mithunam", r"\bmi[td]h?unam"), ("Karkidakam", r"kark[ia]dakam"),
]


# A research note that the source gives no timing at all. It is not timing, so nothing is stored as timing.
NO_TIMING = re.compile(r"^(not stated|no date given)\b", re.I)


def timing_of(raw):
    """The source's timing wording, or None when the research note only says the source gives none."""
    text = clean(raw)
    return None if text and NO_TIMING.match(text) else text


def ml_month_of(timing):
    """The first Malayalam month named in a source's timing wording, as 1 to 12, or None."""
    if not timing:
        return None
    best = None
    for number, (_, pattern) in enumerate(ML_MONTHS, start=1):
        m = re.search(pattern, timing, re.I)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), number)
    return best[1] if best else None
# Photographs held back until a person decides. The reason is kept with the research notes.
IMAGE_HOLD = {
    "sabarimala-ayyappa-temple-sabarimala":
        "Shows the sanctum with pilgrims in front of it. Held until an editor confirms that publishing it respects the temple's photography rules.",
}
images_by_slug: dict[str, dict] = {}
if os.path.exists(IMAGES_FILE):
    for img in json.load(open(IMAGES_FILE, encoding="utf-8")).get("images", []):
        if img.get("slug"):
            images_by_slug[img["slug"]] = img

def usable_image(slug: str, img: dict) -> dict | None:
    """A photograph record ready for import, or None with a note saying why it was left out."""
    url, page = clean(img.get("image_url")), clean(img.get("file_page_url"))
    author, licence = clean(img.get("author")), clean(img.get("licence"))
    if slug in IMAGE_HOLD:
        note(f"{slug}: photograph held back ({IMAGE_HOLD[slug]})")
        return None
    if not (url and page and author and licence):
        note(f"{slug}: photograph dropped, it lacks an address, a file page, an author or a licence")
        return None
    if not (url.startswith("https://upload.wikimedia.org/") and page.startswith("https://commons.wikimedia.org/wiki/File:")):
        note(f"{slug}: photograph dropped, it is not a Wikimedia Commons file")
        return None
    if not OPEN_LICENCE.match(licence):
        note(f"{slug}: photograph dropped, licence '{licence}' is not on the open-licence list")
        return None
    return {"url": url, "page": page, "author": author, "licence": licence, "licence_url": clean(img.get("licence_url")),
            "alt": clean(img.get("alt_en")), "source": None}

# ---------------------------------------------------------------- build records
sites: list[dict] = []
candidates: list[dict] = []
deities: dict[str, dict] = {}
orgs: dict[str, dict] = {}
seen_slugs: set[str] = set()

def canon_deity(name: str) -> tuple[str, str | None, str | None]:
    base = name.strip()
    extra = None
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", base)
    if m:
        base, extra = m.group(1).strip(), m.group(2).strip()
    base = re.sub(r"^(lord|sree|sri|shri|shree)\s+", "", base, flags=re.I).strip()
    form = DEITY_FORMS.get(base.lower())
    if form:
        # A named form of a deity: file it under the deity, keep the form as the site's own name.
        return form, extra, base
    base = DEITY_SYNONYMS.get(base.lower(), base)
    return base, extra, None

def org_for(name: str) -> dict:
    base = re.sub(r"\s*\(.*\)\s*$", "", name).strip()
    slug = slugify(base)
    if slug not in orgs:
        low = base.lower()
        kind = ("devaswom_board" if "devaswom board" in low else
                "temple_trust" if ("devaswom" in low or "trust" in low or "committee" in low) else "other")
        orgs[slug] = {"id": uid("org", slug), "slug": slug, "name_en": base, "kind": kind}
    return orgs[slug]

WORKER_REF = re.compile(r"\b[A-Z]-S\d+\b")
RAW_REF_KEYS = {"source", "seen_in", "ref"}

def public_refs(value, fname):
    """Replace a worker's private source labels (A-S2) in free text with the public source codes."""
    if isinstance(value, str):
        def swap(m):
            k = ref_to_key.get((fname, m.group(0)))
            return sources[k]["code"] if k else m.group(0)
        return WORKER_REF.sub(swap, value)
    if isinstance(value, list):
        return [public_refs(v, fname) for v in value]
    if isinstance(value, dict):
        return {k: (v if k in RAW_REF_KEYS else public_refs(v, fname)) for k, v in value.items()}
    return value

# free-text fields on sources can mention other sources by a worker's private label too
for src in sources.values():
    for field in ("reliability_reason", "usage_restrictions", "coverage", "temple_list_note", "research_notes"):
        src[field] = public_refs(src[field], src["text_from"])

for fname, data in raw.items():
    group = data.get("group", fname)
    data["candidates"] = public_refs(data.get("candidates") or [], fname)
    for s in public_refs(data.get("sites", []), fname):
        def key_of(ref):
            k = ref_to_key.get((fname, ref)) if ref else None
            if ref and not k:
                note(f"{s.get('slug_hint')}: reference {ref} not found in source list")
            return k

        district = s.get("district")
        if district not in DISTRICTS:
            note(f"{s.get('slug_hint')}: unknown district '{district}', record skipped")
            continue
        slug = slugify(s.get("slug_hint") or s["names"][0]["name"])
        if slug in seen_slugs:
            note(f"{slug}: duplicate slug across files, second copy skipped")
            continue
        seen_slugs.add(slug)
        site_type = s.get("site_type") if s.get("site_type") in SITE_TYPES else "other"
        site = {"id": uid("site", slug), "slug": slug, "site_type": site_type, "district": district,
                "locality": clean(s.get("locality")), "group": group, "names": [], "deities": [], "festivals": [],
                "claims": [], "known_gaps": [clean(x) for x in (s.get("missing") or []) if clean(x)],
                "research_notes": clean(s.get("research_notes")), "summary_en": clean(s.get("summary_en")),
                "summary_ml": clean(s.get("summary_ml")), "location": None, "image": None, "org": None,
                "org_source": None}

        primaries: set[str] = set()
        seen_names: set[tuple[str, str]] = set()
        for n in s.get("names") or []:
            name, lang = clean(n.get("name")), n.get("lang")
            if not name or lang not in LANGS or (lang, name) in seen_names:
                continue
            seen_names.add((lang, name))
            kind = n.get("kind") if n.get("kind") in {"primary", "alternate", "historical", "colloquial", "transliteration"} else "alternate"
            if kind == "primary":
                if lang in primaries:
                    kind = "alternate"
                primaries.add(lang)
            site["names"].append({"lang": lang, "script": n.get("script") or ("Mlym" if lang == "ml" else "Latn"),
                                  "name": name, "kind": kind, "found": bool(n.get("as_found_in_source")),
                                  "source": key_of(n.get("source"))})
        if "en" not in primaries:
            en = [n for n in site["names"] if n["lang"] == "en"]
            if not en:
                note(f"{slug}: no English name, record skipped")
                continue
            en[0]["kind"] = "primary"

        mb = s.get("managing_body")
        if mb and clean(mb.get("name")) and slug not in HOLD:
            site["org"] = org_for(mb["name"])
            site["org_source"] = key_of(mb.get("source"))

        loc = s.get("location")
        if loc and loc.get("lat") is not None and loc.get("lng") is not None:
            lat, lng = float(loc["lat"]), float(loc["lng"])
            if 8.0 <= lat <= 13.0 and 74.5 <= lng <= 77.7:
                acc = loc.get("accuracy") if loc.get("accuracy") in {"exact_structure", "premises", "locality", "approximate"} else "approximate"
                method = loc.get("method") if loc.get("method") in {"stated_in_source", "tertiary_reference"} else "tertiary_reference"
                site["location"] = {"lat": round(lat, 6), "lng": round(lng, 6), "accuracy": acc, "method": method,
                                    "source": key_of(loc.get("source"))}
            else:
                note(f"{slug}: coordinates {lat},{lng} fall outside Kerala, dropped")

        seen_d: set[tuple[str, str]] = set()
        for d in s.get("deities") or []:
            if not clean(d.get("name_en")):
                continue
            base, extra, form = canon_deity(d["name_en"])
            dslug = slugify(base)
            role = d.get("role") if d.get("role") in {"presiding", "subsidiary"} else "subsidiary"
            if (dslug, role) in seen_d:
                continue
            seen_d.add((dslug, role))
            deities.setdefault(dslug, {"id": uid("deity", dslug), "slug": dslug, "name_en": base,
                                       "name_ml": DEITY_ML.get(base)})
            site["deities"].append({"deity": dslug, "role": role, "local_name": clean(d.get("local_name_en")) or form,
                                    "local_ml": clean(d.get("name_ml")), "note": extra,
                                    "source": key_of(d.get("source"))})

        for i, f in enumerate(s.get("festivals") or []):
            if not clean(f.get("name_en")):
                continue
            site["festivals"].append({"id": uid("festival", slug, str(i), f["name_en"]), "name_en": clean(f["name_en"]),
                                      "name_ml": clean(f.get("name_ml")), "timing": timing_of(f.get("timing")),
                                      "timing_note": clean(f.get("timing")) if timing_of(f.get("timing")) is None else None,
                                      "ml_month": ml_month_of(timing_of(f.get("timing"))),
                                      "source": key_of(f.get("source"))})

        for i, c in enumerate(s.get("claims") or []):
            statement = clean(c.get("statement"))
            if not statement or len(statement) < 10:
                continue
            ctype = c.get("type") if c.get("type") in CLAIM_TYPES else "other"
            status = c.get("status")
            if status not in ALLOWED_STATUSES:
                note(f"{slug}: claim {i + 1} arrived as '{status}', stored as unverified")
                status = "unverified"
            evidence, seen_e = [], set()
            for e in c.get("evidence") or []:
                k = key_of(e.get("source"))
                if not k or not clean(e.get("summary")):
                    continue
                if not sources[k]["was_fetched"]:
                    note(f"{slug}: claim {i + 1} cited unopened source {sources[k]['code']}, evidence dropped")
                    continue
                ek = (k, clean(e.get("locator")) or "")
                if ek in seen_e:
                    continue
                seen_e.add(ek)
                quote = clean(e.get("quote"))
                evidence.append({"source": k, "locator": clean(e.get("locator")), "summary": clean(e["summary"]),
                                 "supports": e.get("supports") is not False,
                                 "quote": quote[:400] if quote else None,
                                 "quote_lang": e.get("quote_lang") if e.get("quote_lang") in LANGS else None})
            acc_n = len({publisher_of(e["source"]) for e in evidence if e["supports"] and accountable(e["source"])})
            sup_n = len({e["source"] for e in evidence if e["supports"]})
            original = status
            if status == "multi_source" and acc_n < 2:
                status = "single_source" if acc_n == 1 else "unverified"
            elif status == "single_source" and acc_n < 1:
                status = "unverified"
            elif status in {"traditional_account", "disputed"} and sup_n < 1 and not evidence:
                status = "unverified"
            if status != original:
                note(f"{slug}: claim {i + 1} downgraded {original} -> {status} ({acc_n} independent accountable publishers)")
            site["claims"].append({"id": uid("claim", slug, str(i), statement[:80]), "type": ctype, "statement": statement,
                                   "statement_ml": clean(c.get("statement_ml")), "status": status,
                                   "conflict_note": clean(c.get("conflict_note")), "evidence": evidence,
                                   "sort": CLAIM_TYPES.index(ctype) * 10 + min(i, 9)})

        img = s.get("image")
        if img and clean(img.get("image_url")) and clean(img.get("author")) and clean(img.get("licence")) and clean(img.get("file_page_url")):
            if img["image_url"].startswith("https://upload.wikimedia.org/") and "commons.wikimedia.org" in img["file_page_url"]:
                site["image"] = {"url": img["image_url"], "page": img["file_page_url"], "author": clean(img["author"]),
                                 "licence": clean(img["licence"]), "licence_url": clean(img.get("licence_url")),
                                 "source": key_of(img.get("source"))}
            else:
                note(f"{slug}: image is not from Wikimedia Commons, dropped")
        if site["image"] is None and slug in images_by_slug:
            site["image"] = usable_image(slug, images_by_slug[slug])

        publishable = [c for c in site["claims"] if c["status"] in PUBLIC_STATUSES]
        site["status"] = "source_supported" if publishable else "in_research"
        if slug in HOLD:
            site["status"] = "in_research"
            site["research_notes"] = (HOLD[slug] + " " + (site["research_notes"] or "")).strip()
            note(f"{slug}: held back from the preview ({HOLD[slug].split(':')[0].lower()})")
        sites.append(site)

    for c in data.get("candidates", []):
        name = clean(c.get("name"))
        district = c.get("district")
        if not name or district not in DISTRICTS:
            continue
        slug = slugify(name if district.lower() in name.lower() else f"{name} {district}")
        if slug in seen_slugs:
            continue
        seen_slugs.add(slug)
        k = ref_to_key.get((fname, c.get("seen_in")))
        opened = bool(k and sources[k]["was_fetched"])
        candidates.append({"id": uid("site", slug), "slug": slug, "name": name, "name_ml": clean(c.get("name_ml")),
                           "district": district, "locality": clean(c.get("locality")),
                           "site_type": c.get("site_type") if c.get("site_type") in SITE_TYPES else "temple",
                           "source": k,
                           "note": ((clean(c.get("note")) or "") + ("" if opened else " [Lead from a search result; the page was not opened.]")).strip(),
                           "group": group})

# a candidate that is really one of the researched sites is not a new lead
def name_tokens(s: str) -> set[str]:
    stop = {"temple", "sree", "sri", "shri", "the", "of", "kavu", "devi", "swamy", "swami", "bhagavathy", "bhagavathi", "mahadeva", "shiva", "krishna"}
    return {t for t in re.split(r"[^a-z0-9]+", s.lower()) if len(t) > 3 and t not in stop}
# Leads that share a place name with a researched site but are a different place.
DISTINCT_CANDIDATES = {"Kaviyoor Mahadeva Temple"}  # the structural temple at Kaviyoor, not the rock-cut cave temple
kept = []
for c in candidates:
    ct = set() if c["name"] in DISTINCT_CANDIDATES else name_tokens(c["name"])
    dup = next((s for s in sites if s["district"] == c["district"] and ct and
                any(len(ct & name_tokens(n["name"])) >= max(1, min(2, len(ct))) for n in s["names"] if n["lang"] == "en")), None)
    if dup:
        note(f"candidate '{c['name']}' looks like researched site {dup['slug']}, not added as a lead")
    else:
        kept.append(c)
candidates = kept

# ---------------------------------------------------------------- write SQL
L: list[str] = []
w = L.append
w("-- GENERATED by scripts/build_research_import.py. Do not edit by hand.")
w("-- STAGING ONLY. Full replace of AI-imported research content; safe to run again.")
w("-- Every row is origin = ai_assisted and unreviewed. Nothing here is human-verified.")
w("delete from public.sacred_sites where origin = 'ai_assisted' and origin_detail like 'research-import%';")
# Organisations made by this importer have deterministic (version 5) ids. Remove the ones no site
# refers to any more, so a managing body dropped from the research does not linger in public view.
w("delete from public.organizations o where substring(o.id::text from 15 for 1) = '5' and not exists (select 1 from public.sacred_sites s where s.managing_org_id = o.id);")
w("delete from public.sources where origin = 'ai_assisted' and not exists (select 1 from public.claim_evidence e where e.source_id = public.sources.id);")

for s in sorted(sources.values(), key=lambda x: x["code"]):
    w("insert into public.sources (id, code, title, publisher, url, bibliographic_reference, language_codes, category, reliability, reliability_reason, use_policy, usage_restrictions, coverage, accessed_on, was_fetched, lists_temples, temple_list_note, research_notes, origin, is_public) values ("
      + ", ".join([q(s["id"]), q(s["code"]), q(s["title"]), q(s["publisher"]), q(s["url"]), q(s["bibliographic_reference"]),
                   qarr(s["language_codes"]), q(s["category"]), q(s["reliability"]), q(s["reliability_reason"]),
                   q(s["use_policy"]), q(s["usage_restrictions"]), q(s["coverage"]), q(s["accessed_on"]),
                   q(s["was_fetched"]), q(s["lists_temples"]), q(s["temple_list_note"]), q(s["research_notes"]),
                   "'ai_assisted'", q(s["was_fetched"])])
      + ") on conflict (id) do update set title = excluded.title, publisher = excluded.publisher, reliability = excluded.reliability, reliability_reason = excluded.reliability_reason, use_policy = excluded.use_policy, usage_restrictions = excluded.usage_restrictions, coverage = excluded.coverage, was_fetched = excluded.was_fetched, lists_temples = excluded.lists_temples, temple_list_note = excluded.temple_list_note, research_notes = excluded.research_notes, is_public = excluded.is_public;")

for o in orgs.values():
    w(f"insert into public.organizations (id, slug, name_en, kind) values ({q(o['id'])}, {q(o['slug'])}, {q(o['name_en'])}, {q(o['kind'])}) on conflict (slug) do nothing;")
for d in deities.values():
    nl = {"ml": d["name_ml"]} if d["name_ml"] else {}
    w(f"insert into public.deities (id, slug, name_en, name_local) values ({q(d['id'])}, {q(d['slug'])}, {q(d['name_en'])}, {qj(nl)}) on conflict (slug) do nothing;")

def sid(key):
    return q(sources[key]["id"]) if key else "null"

def district_id(name):
    return f"(select id from public.districts where name_en = {q(name)})"

for s in sites:
    detail = f"research-import group {s['group']} 2026-11-28"
    org = f"(select id from public.organizations where slug = {q(s['org']['slug'])})" if s["org"] else "null"
    w(f"insert into public.sacred_sites (id, slug, site_type, district_id, locality, managing_org_id, managing_org_source_id, status, origin, origin_detail, known_gaps) values ({q(s['id'])}, {q(s['slug'])}, {q(s['site_type'])}, {district_id(s['district'])}, {q(s['locality'])}, {org}, {sid(s['org_source'])}, {q(s['status'])}, 'ai_assisted', {q(detail)}, {qarr(s['known_gaps'])});")
    if s["research_notes"]:
        w(f"insert into public.site_research (site_id, research_notes, last_researched_on) values ({q(s['id'])}, {q(s['research_notes'])}, '2026-11-28');")
    for n in s["names"]:
        w(f"insert into public.site_names (site_id, language_code, script, name, kind, origin, as_found_in_source, source_id) values ({q(s['id'])}, {q(n['lang'])}, {q(n['script'])}, {q(n['name'])}, {q(n['kind'])}, 'original', {q(n['found'])}, {sid(n['source'])});")
    if s["location"]:
        l = s["location"]
        w(f"insert into public.site_locations (site_id, lat, lng, accuracy, method, is_primary, source_id) values ({q(s['id'])}, {l['lat']}, {l['lng']}, {q(l['accuracy'])}, {q(l['method'])}, true, {sid(l['source'])});")
    for d in s["deities"]:
        ll = {"ml": d["local_ml"]} if d["local_ml"] else {}
        w(f"insert into public.site_deities (site_id, deity_id, role, local_name, local_name_local, source_id, note) values ({q(s['id'])}, (select id from public.deities where slug = {q(d['deity'])}), {q(d['role'])}, {q(d['local_name'])}, {qj(ll)}, {sid(d['source'])}, {q(d['note'])});")
    for f in s["festivals"]:
        nl = {"ml": f["name_ml"]} if f["name_ml"] else {}
        w(f"insert into public.site_festivals (id, site_id, name_en, name_local, timing_text, ml_month, source_id) values ({q(f['id'])}, {q(s['id'])}, {q(f['name_en'])}, {qj(nl)}, {q(f['timing'])}, {f['ml_month'] or 'null'}, {sid(f['source'])});")
    for c in s["claims"]:
        w(f"insert into public.claims (id, site_id, claim_type, statement, language_code, status, conflict_note, origin, origin_detail, sort_order) values ({q(c['id'])}, {q(s['id'])}, {q(c['type'])}, {q(c['statement'])}, 'en', {q(c['status'])}, {q(c['conflict_note'])}, 'ai_assisted', {q(detail)}, {c['sort']});")
        if c["statement_ml"]:
            w(f"insert into public.claim_translations (claim_id, language_code, statement, origin, translated_by) values ({q(c['id'])}, 'ml', {q(c['statement_ml'])}, 'machine_translation', 'ai-research-agent');")
        for e in c["evidence"]:
            w(f"insert into public.claim_evidence (claim_id, source_id, locator, summary, supports, quote, quote_language, accessed_on) values ({q(c['id'])}, {sid(e['source'])}, {q(e['locator'])}, {q(e['summary'])}, {q(e['supports'])}, {q(e['quote'])}, {q(e['quote_lang'])}, '2026-11-28');")
    if s["summary_en"]:
        w(f"insert into public.site_texts (site_id, language_code, kind, body, text_origin, content_origin) values ({q(s['id'])}, 'en', 'summary', {q(s['summary_en'])}, 'original', 'ai_assisted');")
    if s["summary_ml"]:
        w(f"insert into public.site_texts (site_id, language_code, kind, body, text_origin, content_origin) values ({q(s['id'])}, 'ml', 'summary', {q(s['summary_ml'])}, 'machine_translation', 'ai_assisted');")
    if s["image"]:
        im = s["image"]
        # moderation stays at its default, pending: visible in the research preview only, until an editor approves it
        w(f"insert into public.media_assets (site_id, url, source_page_url, author, licence, licence_url, alt_text, is_primary, source_id) values ({q(s['id'])}, {q(im['url'])}, {q(im['page'])}, {q(im['author'])}, {q(im['licence'])}, {q(im['licence_url'])}, {q(im.get('alt'))}, true, {sid(im['source'])});")

for c in candidates:
    detail = f"research-import group {c['group']} 2026-11-28"
    w(f"insert into public.sacred_sites (id, slug, site_type, district_id, locality, status, origin, origin_detail, discovered_in_source_id, discovery_note) values ({q(c['id'])}, {q(c['slug'])}, {q(c['site_type'])}, {district_id(c['district'])}, {q(c['locality'])}, 'candidate', 'ai_assisted', {q(detail)}, {sid(c['source'])}, {q(c['note'] or None)});")
    w(f"insert into public.site_names (site_id, language_code, script, name, kind, origin, as_found_in_source, source_id) values ({q(c['id'])}, 'en', 'Latn', {q(c['name'])}, 'primary', 'original', true, {sid(c['source'])});")
    if c["name_ml"]:
        w(f"insert into public.site_names (site_id, language_code, script, name, kind, origin, as_found_in_source, source_id) values ({q(c['id'])}, 'ml', 'Mlym', {q(c['name_ml'])}, 'primary', 'original', true, {sid(c['source'])});")

# The opening picture on the home page: only photographs that were looked at and found to work as a wide
# opening view (the whole building, no person as the subject). An editor can change the list later in app_settings.
HERO_FIRST = [
    "sree-padmanabhaswamy-temple-thiruvananthapuram",
    "ambalappuzha-sree-krishna-swamy-temple",
    "ananthapura-lake-temple-kasaragod",
]
# Fine on the record's own page, but not as the opening picture of the whole site.
HERO_NEVER = {
    "kottiyoor-mahadeva-temple-akkare-ikkare-kottiyoor": "Worshippers wading through the shrine are prominent in the picture.",
}
with_image = {s["slug"] for s in sites if s.get("image")}
hero_ok = [slug for slug, img in images_by_slug.items() if img.get("suitable_for_hero") and slug in with_image and slug not in HERO_NEVER]
hero_sites = [x for x in HERO_FIRST if x in hero_ok] + [x for x in hero_ok if x not in HERO_FIRST]
w("insert into public.app_settings (key, value, description, is_public) values ('home_hero_sites', "
  + qj(hero_sites) + ", 'Records whose main photograph may open the home page, in order of preference. The first one that has a photograph is used.', true) "
  "on conflict (key) do update set value = excluded.value, description = excluded.description, is_public = true;")

os.makedirs(os.path.dirname(OUT_SQL), exist_ok=True)
open(OUT_SQL, "w", encoding="utf-8").write("\n".join(L) + "\n")

# ---------------------------------------------------------------- exports and report
os.makedirs(EXPORT, exist_ok=True)
def src_public(k):
    s = sources[k]
    return {"code": s["code"], "title": s["title"], "publisher": s["publisher"], "url": s["url"],
            "reliability": s["reliability"], "category": s["category"]}
export_sites = []
for s in sites:
    export_sites.append({
        "slug": s["slug"], "status": s["status"], "site_type": s["site_type"], "district": s["district"],
        "locality": s["locality"], "names": [{"lang": n["lang"], "name": n["name"], "kind": n["kind"], "as_found_in_source": n["found"]} for n in s["names"]],
        "managing_body": s["org"]["name_en"] if s["org"] else None, "location": s["location"] and {k: s["location"][k] for k in ("lat", "lng", "accuracy", "method")},
        "deities": [{"deity": deities[d["deity"]]["name_en"], "role": d["role"], "local_name": d["local_name"]} for d in s["deities"]],
        "festivals": [{"name": f["name_en"], "timing": f["timing"], "ml_month": f["ml_month"]} for f in s["festivals"]],
        "claims": [{"type": c["type"], "status": c["status"], "statement": c["statement"], "statement_ml_machine": c["statement_ml"],
                    "conflict_note": c["conflict_note"],
                    "evidence": [{"source": sources[e["source"]]["code"], "locator": e["locator"], "summary": e["summary"], "supports": e["supports"], "quote": e["quote"], "quote_lang": e["quote_lang"]} for e in c["evidence"]]}
                   for c in s["claims"]],
        "known_gaps": s["known_gaps"], "origin": "ai_assisted", "review": "unreviewed"})
json.dump({"generated_from": [os.path.basename(f) for f in files], "note": "AI-assisted research, not human-reviewed.",
           "sites": export_sites, "sources": [src_public(k) for k in sorted(sources, key=lambda k: sources[k]["code"])]},
          open(os.path.join(EXPORT, "kerala_sites.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
with open(os.path.join(EXPORT, "kerala_sites.csv"), "w", newline="", encoding="utf-8") as fh:
    cw = csv.writer(fh)
    cw.writerow(["slug", "status", "site_type", "district", "locality", "name_en", "name_ml", "presiding_deity", "managing_body", "lat", "lng", "claims", "sources", "known_gaps"])
    for s in sites:
        en = next((n["name"] for n in s["names"] if n["lang"] == "en" and n["kind"] == "primary"), "")
        ml = next((n["name"] for n in s["names"] if n["lang"] == "ml"), "")
        pd = next((deities[d["deity"]]["name_en"] for d in s["deities"] if d["role"] == "presiding"), "")
        srcs = {e["source"] for c in s["claims"] for e in c["evidence"]}
        cw.writerow([s["slug"], s["status"], s["site_type"], s["district"], s["locality"] or "", en, ml, pd,
                     s["org"]["name_en"] if s["org"] else "", s["location"]["lat"] if s["location"] else "",
                     s["location"]["lng"] if s["location"] else "", len(s["claims"]), len(srcs), len(s["known_gaps"])])
with open(os.path.join(EXPORT, "kerala_candidates.csv"), "w", newline="", encoding="utf-8") as fh:
    cw = csv.writer(fh)
    cw.writerow(["slug", "name", "name_ml", "district", "locality", "site_type", "seen_in_source", "note"])
    for c in candidates:
        cw.writerow([c["slug"], c["name"], c["name_ml"] or "", c["district"], c["locality"] or "", c["site_type"],
                     sources[c["source"]]["code"] if c["source"] else "", c["note"]])
with open(os.path.join(EXPORT, "source_registry.csv"), "w", newline="", encoding="utf-8") as fh:
    cw = csv.writer(fh)
    cw.writerow(["code", "title", "publisher", "url", "languages", "category", "reliability", "use_policy", "opened", "lists_temples", "usage_restrictions", "coverage"])
    for s in sorted(sources.values(), key=lambda x: x["code"]):
        cw.writerow([s["code"], s["title"], s["publisher"] or "", s["url"] or "", ",".join(s["language_codes"]), s["category"],
                     s["reliability"], s["use_policy"], s["was_fetched"], s["lists_temples"], s["usage_restrictions"] or "", s["coverage"] or ""])

by_d = Counter(s["district"] for s in sites)
cand_d = Counter(c["district"] for c in candidates)
status_c = Counter(c["status"] for s in sites for c in s["claims"])
lines = ["# Research import report", "", "Generated by `scripts/build_research_import.py`. All content is AI-assisted and unreviewed.", "",
         f"- Raw files: {', '.join(os.path.basename(f) for f in files)}",
         f"- Sources: {len(sources)} ({sum(1 for s in sources.values() if s['was_fetched'])} opened, {sum(1 for s in sources.values() if not s['was_fetched'])} unopened leads kept private)",
         f"- Researched sites: {len(sites)} ({sum(1 for s in sites if s['status'] == 'source_supported')} source-supported)",
         f"- Candidates (leads only): {len(candidates)}",
         f"- Claims: {sum(status_c.values())} " + ", ".join(f"{k} {v}" for k, v in status_c.most_common()),
         f"- Sites with a Malayalam name seen in a source: {sum(1 for s in sites if any(n['lang'] == 'ml' and n['found'] for n in s['names']))}; with a Malayalam name normalised by the researcher: {sum(1 for s in sites if any(n['lang'] == 'ml' and not n['found'] for n in s['names']))}",
         f"- Sites with coordinates: {sum(1 for s in sites if s['location'])}; with a licensed image: {sum(1 for s in sites if s['image'])}", "",
         "| District | Researched sites | Candidates |", "|---|---|---|"]
lines += [f"| {d} | {by_d.get(d, 0)} | {cand_d.get(d, 0)} |" for d in DISTRICTS]
all_festivals = [(s, f) for s in sites for f in s["festivals"]]
with_month = [(s, f) for s, f in all_festivals if f["ml_month"]]
lines += ["", "## Festivals and Malayalam months", "",
          f"{len(with_month)} of {len(all_festivals)} festival rows have a Malayalam month, read from the source's own timing wording. "
          "Where the wording names two months, the first is stored. The rest have no month, because their source gives none.", "",
          f"{sum(1 for _, f in all_festivals if f['timing'] is None)} rows have no timing stored, because the source gives none. The research note for each is shown in brackets.", "",
          "| Site | Festival | Month stored | Source wording |", "|---|---|---|---|"]
lines += [f"| {s['slug']} | {f['name_en']} | {ML_MONTHS[f['ml_month'] - 1][0] if f['ml_month'] else ''} | {(f['timing'] or '[no timing: ' + (f['timing_note'] or 'none given') + ']').replace('|', '/')} |" for s, f in all_festivals]
lines += ["", "## Automatic corrections and flags", ""] + ([f"- {r}" for r in report] or ["- None."])
open(os.path.join(EXPORT, "import_report.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
print("\n".join(lines[:14 + len(DISTRICTS)]))
print(f"flags: {len(report)}; sql: {os.path.getsize(OUT_SQL)} bytes, {len(L)} statements")
