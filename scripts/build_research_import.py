#!/usr/bin/env python3
"""Turn the research files into one merge import for STAGING.

Input   research/raw/*.json                first round: records and leads (research/RESEARCH_BRIEF.md)
        research/leads-round/out/*.json    second round: the first round's leads looked at again
        research/media-round/out/*.json    media round: more sources, and outside resources, for existing records
        research/dates-round/out/*.json    dates round: Malayalam names, and festival dates for 2026-27
Output  db/seed/research_import.sql        the state the files describe, then scripts/research_import_merge.sql
        research/export/*                  datasets, and import_report.md saying what was changed or held and why
        research/source_codes.json         public source codes (only ever added to)
        research/import_state.json         fingerprints of research notes the import has written (only ever added to)

The SQL replaces nothing wholesale. It loads the wanted state into temporary tables, and the merge
half then changes only what differs. It never deletes a record, a source or an outside resource, and
it leaves alone whatever a signed-in person has worked on. Run twice, the second run changes nothing.

  --rounds 1|2|3|4 how many rounds to read (default 4). --rounds 1 reproduces the first import exactly.
  --out DIR        write research_import.sql and research_import_preview.sql into DIR and touch nothing else.
                   The preview ends by raising an error that carries the counts, so it undoes itself.

Rules enforced mechanically here, whatever a researcher wrote:
  * no claim may arrive as "verified" (that status belongs to human reviewers);
  * evidence that cites a source nobody had opened by that round is dropped;
  * "multi_source" needs two accountable sources from different publishers (two pages of
    one website are one voice), "single_source" needs one, otherwise the claim is downgraded;
  * records and statements on the hold lists stay in research, where visitors cannot see them;
  * a site is "source_supported" only if at least one publishable claim survives;
  * an outside resource (video, photograph, article) always arrives pending and is never evidence.
Every imported row is marked origin = ai_assisted and review = unreviewed.
"""
from __future__ import annotations
import argparse, csv, glob, hashlib, json, os, re, sys, uuid
from urllib.parse import urlparse
from collections import Counter, defaultdict

ap = argparse.ArgumentParser(description="Build the research import for staging from the research files.")
ap.add_argument("--rounds", type=int, choices=(1, 2, 3, 4), default=4, help="how many research rounds to read (default 4)")
ap.add_argument("--out", metavar="DIR", help="write only research_import.sql and research_import_preview.sql into DIR")
args = ap.parse_args()
ROUNDS = args.rounds

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "research", "raw")
LEADS = os.path.join(ROOT, "research", "leads-round", "out")
MEDIA = os.path.join(ROOT, "research", "media-round", "out")
DATES = os.path.join(ROOT, "research", "dates-round", "out")
CLAIM_REFS_FILE = os.path.join(ROOT, "research", "media-round", "round1_claim_refs.json")
EXPORT = os.path.join(ROOT, "research", "export")
OUT_SQL = os.path.join(ROOT, "db", "seed", "research_import.sql")
MERGE_SQL = os.path.join(ROOT, "scripts", "research_import_merge.sql")
CODES_FILE = os.path.join(ROOT, "research", "source_codes.json")
STATE_FILE = os.path.join(ROOT, "research", "import_state.json")
NS = uuid.UUID("6b0d1c1e-5f0a-4f6e-9d55-4b8a3c2f7a10")  # fixed namespace: stable ids across runs
ROUND1_DATE = "2026-11-28"   # the first round's files carry no usable date of their own
SQL_LIMIT = 3_000_000        # what the staging deploy inbox accepts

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
                  "dharma sastha": "Sastha", "narasimha": "Narasimha", "mahadeva": "Shiva",
                  # spellings met in the second round
                  "parvathi": "Parvathy", "parswanatha": "Parshvanatha", "naga yakshi": "Nagayakshi",
                  "lakshmi devi": "Lakshmi", "naga": "Serpent deities"}
# Named forms that sources use for a deity at one site. Kept deliberately short:
# only identifications that the sources themselves state.
DEITY_FORMS = {"ananthapadmanabha swamy": "Vishnu", "ananthapadmanabha": "Vishnu",
               "padmanabha": "Vishnu", "padmanabhaswamy": "Vishnu", "padmanabha swamy": "Vishnu",
               # second round: the researcher wrote "(Vishnu)" beside both
               "janardhana": "Vishnu", "varaha": "Vishnu"}
# Descriptions that are not a name. The deity is filed under its name, the rest kept as a note.
DEITY_REWRITES = {"Ayyappa (Sastha) with consort and son": ("Ayyappa", "Sastha, with consort and son"),
                  "Shiva with Parvathi": ("Shiva", "With Parvathi")}
DEITY_ML = {"Shiva": "ശിവൻ", "Vishnu": "വിഷ്ണു", "Krishna": "ശ്രീകൃഷ്ണൻ", "Bhadrakali": "ഭദ്രകാളി",
            "Bhagavathy": "ഭഗവതി", "Durga": "ദുർഗ്ഗ", "Ganesha": "ഗണപതി", "Sastha": "ശാസ്താവ്",
            "Nagaraja": "നാഗരാജാവ്", "Muthappan": "മുത്തപ്പൻ", "Parvathy": "പാർവതി",
            "Subrahmanya": "സുബ്രഹ്മണ്യൻ", "Ayyappa": "അയ്യപ്പൻ", "Rama": "ശ്രീരാമൻ", "Hanuman": "ഹനുമാൻ",
            "Brahma": "ബ്രഹ്മാവ്", "Serpent deities": "നാഗദൈവങ്ങൾ", "Narasimha": "നരസിംഹം",
            "Mahavira": "മഹാവീരൻ", "Parshvanatha": "പാർശ്വനാഥൻ", "Lakshmi": "ലക്ഷ്മി", "Saraswathi": "സരസ്വതി"}

report: list[str] = []
def note(msg: str) -> None:
    report.append(msg)

def stop(msg: str):
    """A problem that must not be skipped over: say so and write nothing."""
    sys.exit("build_research_import: " + msg)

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

def short(text: str, n: int = 70) -> str:
    text = " ".join(str(text).split())
    return text if len(text) <= n else text[:n].rstrip() + "…"

def md5(text: str) -> str:
    return hashlib.md5(text.encode("utf-8")).hexdigest()

# Characters that have no business in a record: control codes (new line and tab are kept),
# and the invisible marks that reorder text on screen. Joiners that Malayalam needs are kept.
_DROP = re.compile("[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]")
_LINE = re.compile("[\u2028\u2029]")
scrubbed: Counter = Counter()

def scrub(v, where: str):
    if isinstance(v, str):
        out = _DROP.sub("", _LINE.sub(" ", v))
        if out != v:
            scrubbed[where] += 1
        return out
    if isinstance(v, list):
        return [scrub(x, where) for x in v]
    if isinstance(v, dict):
        return {k: scrub(x, where) for k, x in v.items()}
    return v

# ---------------------------------------------------------------- load the research files
# site_images.json is not a research group: it is merged by slug further down.
IMAGES_FILE = os.path.join(RAW, "site_images.json")
round_files: list[tuple[int, str, str]] = []   # (round, the name the file is known by here, path)
for p in sorted(f for f in glob.glob(os.path.join(RAW, "*.json")) if os.path.abspath(f) != os.path.abspath(IMAGES_FILE)):
    round_files.append((1, os.path.basename(p), p))
if not round_files:
    sys.exit("no raw research files found")
if ROUNDS >= 2:
    round_files += [(2, "leads-round/" + os.path.basename(p), p) for p in sorted(glob.glob(os.path.join(LEADS, "group_*.json")))]
if ROUNDS >= 3:
    round_files += [(3, "media-round/" + os.path.basename(p), p) for p in sorted(glob.glob(os.path.join(MEDIA, "*.json")))]
if ROUNDS >= 4:
    round_files += [(4, "dates-round/" + os.path.basename(p), p) for p in sorted(glob.glob(os.path.join(DATES, "*.json")))]
files = [fid for _, fid, _ in round_files]

sources: dict[str, dict] = {}          # key -> merged source
ref_to_key: dict[tuple[str, str], str] = {}  # (file, ref) -> key
fetched_round: dict[str, int] = {}     # key -> the first round in which somebody opened the page
late_notes: dict[str, list[tuple[str, str]]] = defaultdict(list)

# stable public codes for sources, kept in a small append-only file
codes: dict[str, str] = json.load(open(CODES_FILE)) if os.path.exists(CODES_FILE) else {}
code_to_key = {v: k for k, v in codes.items()}

def source_key(s: dict) -> str:
    return norm_url(s.get("url")) or ("bib:" + (s.get("bibliographic_reference") or s.get("title") or ""))

def add_source(fname: str, s: dict, rnd: int = 1) -> None:
    key = source_key(s)
    registered = clean(s.get("source_code"))
    if registered:
        # a later round naming a source that is already registered: trust the code over the address
        if registered in code_to_key:
            key = code_to_key[registered]
        else:
            note(f"{fname}: source {s['ref']} names code {registered}, which is not registered; matched by its address instead")
    ref_to_key[(fname, s["ref"])] = key
    cat = s.get("category") or "community"
    if cat not in SOURCE_CATEGORIES:
        note(f"source {s['ref']}: unknown category '{cat}' stored as community")
        cat = "community"
    rel = s.get("reliability") if s.get("reliability") in {"high", "medium", "low", "unassessed"} else "unassessed"
    fetched = bool(s.get("fetched"))
    if fetched:
        fetched_round.setdefault(key, rnd)   # files are read in round order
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
            if rnd == 1:
                old["research_notes"] = ((old["research_notes"] or "") + " | " + new["research_notes"]).strip(" |")
            else:
                late_notes[key].append((fname, new["research_notes"]))   # joined once the codes are known

raw = {}
round_of: dict[str, int] = {}
for rnd, fname, path in round_files:
    data = scrub(json.load(open(path, encoding="utf-8")), fname)
    raw[fname] = data
    round_of[fname] = rnd
    for s in data.get("sources", []):
        add_source(fname, s, rnd)
for where, n in scrubbed.items():
    note(f"{where}: control or text-direction characters removed from {n} text value(s)")

next_n = max([int(c.split("-")[-1]) for c in codes.values()] or [0]) + 1
new_codes = 0
for key in sorted(sources):
    if key not in codes:
        codes[key] = f"KS-SRC-{next_n:04d}"
        next_n += 1
        new_codes += 1
if new_codes and not args.out:
    json.dump(codes, open(CODES_FILE, "w"), indent=1, ensure_ascii=False, sort_keys=True)
for key, s in sources.items():
    s["code"] = codes[key]
    s["id"] = uid("source", key)

def accountable(key: str) -> bool:
    s = sources[key]
    return s["was_fetched"] and s["reliability"] in {"high", "medium"} and s["use_policy"] != "lead_only"

# Independence. Two pages from one publisher are one voice, so "multi_source" is counted by
# publisher and not by page. Hosts grouped below are treated as one publisher because the
# researchers found the text on one to be derived from the other, or because they are one house.
PUBLISHER_FAMILIES = [{"keralatourism.org", "incredibleindia.gov.in", "incredibleindia.org"},
                      {"onmanorama.com", "manoramaonline.com", "specials.manoramaonline.com"}]
# Single pages whose text a researcher found to be copied from another publisher. Only the page
# is treated as that publisher's voice, not the whole website.
DERIVED_PAGES = {"https://wayanad.gov.in/en/culture-heritage": "keralatourism.org"}

def publisher_of(key: str) -> str:
    url = sources[key].get("url")
    if not url:
        return key
    host = DERIVED_PAGES.get(norm_url(url))
    if not host:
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
    # second round
    "valliyankavu-devi-temple-peruvanthanam-idukki":
        "Held for a human decision: the researcher marked this record sensitive. Its source also recounts tribal "
        "custodianship of the temple, a court case, and a Devaswom Board taking over the temple's rights in 1993. "
        "Not shown to visitors until an editor decides whether and how it may be published.",
    "tulur-vanam-kekulom-panathur-kasaragod":
        "Held for a human decision: the record rests on one thin source, and the place may be a sacred grove "
        "rather than a shrine. Not shown to visitors until an editor decides whether and how it may be published.",
    "valiyakoikal-temple-pandalam":
        "Held for a human decision: the source links the temple to the Pandalam royal family, does not say who "
        "owns or manages it, and does not name the deity directly. Not shown to visitors until an editor decides "
        "whether and how it may be published.",
}
# A type the research file gives that a person has corrected here, with the reason.
TYPE_OVERRIDES = {
    "vizhinjam-rock-cut-cave-temple":
        ("cave_temple", "the first round listed it as a cave temple and the researcher's own name for it is 'Vizhinjam Rock-Cut Cave'"),
}
# Statements from the media round that stay hidden (unverified) until an editor has checked them,
# because the researcher asked for exactly that. Keyed by record and the statement's opening words.
HOLD_CLAIMS = {
    ("mangala-devi-kannagi-temple-periyar-idukki", "The Federal reported in 2025 that the Tamil Nadu government had declared"):
        "the researcher asks for official sources from both states before this is used",
    ("lokanarkavu-temple-memunda-vadakara", "Kerala Tourism says the temple is believed to be the family temple of"):
        "the researcher asks that the community's name be checked with the temple before this is shown",
    ("sree-kurumba-bhagavathy-temple-kodungallur", "The Hindu reported that two youths were taken into custody"):
        "the researcher marked this sensitive, to be checked before it is shown",
}
# What readers see beside a media-round statement marked "sources differ". The researchers wrote
# these notes with references to other statements (C03 and so on), which mean nothing to a reader,
# so each one is written out here. A new note that carries such a reference stops the build.
PUBLIC_NOTES = {
    ("sree-padmanabhaswamy-temple-thiruvananthapuram", "Sources differ on when the Ottakkal Mandapam was set up"):
        "1461 versus 1731.",
    ("madavoorpara-rock-cut-shiva-temple-thiruvananthapuram", "Sources differ on which body protects the site"):
        "State department versus ASI. A Wikimedia Commons photograph describes itself as an ASI monument, "
        "which is a pointer, not evidence.",
    ("madavoorpara-rock-cut-shiva-temple-thiruvananthapuram", "Datings differ:"):
        "Kerala Tourism gives the 9th century.",
    ("vilwadrinatha-temple-thiruvilwamala", "Kerala Tourism describes the Punarjani cave as a 150-metre passage"):
        "The Cochin Devaswom Board's diary gives roughly 500 metres. Kerala Tourism is not independent research either.",
    ("valliyoorkavu-bhagavathy-temple-mananthavady", "Kerala Tourism's temple page puts the ten-day festival in January-February"):
        "Kerala Tourism's festival record gives fourteen days in March-April. Both are Kerala Tourism pages; "
        "the Devaswom's own notice is needed.",
}
# A correction a media-round researcher proposed to a first-round statement, accepted here by a person.
# The statement's words are not changed: it is marked "sources differ", with the other sources attached.
CORRECTIONS = {
    ("madavoorpara-rock-cut-shiva-temple-thiruvananthapuram", "C01"): {
        "public_note": "Kerala Tourism gives about 300 feet above sea level. Two newspaper reports, in The Asian Age "
                       "and a PTI report carried by Onmanorama, give about 1,800 feet.",
        "contradicting": {"TVM-S10": "Gives the height of the hill as about 1,800 feet above sea level, not 300.",
                          "TVM-S8": "The PTI report gives about 1,800 feet above sea level, not 300."},
    },
}
# Records that may take their map position from a media-round statement of the form "... gives the
# temple's coordinates as latitude X, longitude Y". A person adds a record here after checking that
# showing the position is appropriate. All four are large public temples whose positions the state
# tourism department publishes on its own temple pages (two of them carry "kavu" in their names).
POSITION_FROM_STATEMENT = {"lokanarkavu-temple-memunda-vadakara", "tali-shiva-temple-kozhikode",
                           "thirunelli-temple-wayanad", "valliyoorkavu-bhagavathy-temple-mananthavady"}
COORD_STATEMENT = re.compile(r"coordinates as latitude (-?\d+(?:\.\d+)?), longitude (-?\d+(?:\.\d+)?)", re.I)

# Edits to the public lists of gaps ("Not yet documented"), made by a person who read every list after the
# media round; the import report prints the lists. The rules above put an earlier gap and the researcher's
# shorter wording of it side by side when the two share few words, and they take the researcher's word that
# a new statement answers a gap. These entries settle the cases where that went wrong. A line is named by
# its opening words and must be found, or the build stops. Every edit is written to the report and to the
# record's staff notes.
#   ("drop", line, why)                   the line is left out of the public list
#   ("replace", line, text, why)          the line is shown as `text`
#   ("keep", earlier gap, text, why)      an earlier gap that a new statement was offered as the answer to, and
#                                         does not answer in full, stays on the list as `text`
SAME_AS_EARLIER = "the earlier, fuller line says the same"
GAP_EDITS = {
    "ambalappuzha-sree-krishna-swamy-temple": [
        ("drop", "The full text of the New Indian Express article",
         "a note for editors about an article that was not read in full, not a gap in the record"),
    ],
    "chettikulangara-bhagavathy-temple-mavelikkara": [
        ("drop", "The temple's own website (chettikulangara.org) was not tried again",
         "the earlier line about the temple's own site says the same"),
    ],
    "thrikkakara-vamanamoorthy-temple-thrikkakara": [
        ("replace", "Any basis for Kerala Tourism's 'nearly 2,500 years' for the engravings",
         "Any basis for Kerala Tourism's 'nearly 2,500 years' for the engravings; the figure is not recorded here "
         "as a statement", "worded for readers"),
    ],
    "karikkode-bhagavathy-temple-thodupuzha-idukki": [
        ("drop", "The 'annamalai temple' link: Wikimedia Commons has photographs",
         "it names a photographer and describes a neighbouring temple from photograph captions; the earlier line "
         "already lists the gap"),
    ],
    "parassinikadavu-muthappan-madappura-kannur": [("drop", "Managing body", SAME_AS_EARLIER)],
    "thodeekulam-shiva-temple-kannavam": [("drop", "Protected status", SAME_AS_EARLIER)],
    "mridanga-saileswari-temple-muzhakkunnu": [
        ("drop", "The temple's own site (mridangasaileswaritemple.org) not yet opened", "the earlier line says the same"),
    ],
    "madhur-madanantheswara-siddhivinayaka-temple-kasaragod": [("drop", "Construction dates", SAME_AS_EARLIER)],
    "achankovil-sastha-temple-achankovil": [
        ("keep", "Distances, nearest towns and the river or forest range", "Distances and nearest towns",
         "the new statement gives the river, the forest and the height above sea level, not distances or towns"),
    ],
    "ettumanoor-mahadeva-temple-kottayam": [
        ("keep", "Protected-monument status of the murals", "Protected-monument status of the murals",
         "the new statement is about the restoration of the murals, not about protection in law"),
    ],
    "vaikom-mahadeva-temple-kottayam": [
        ("replace", "An independent written second source for the Satyagraha",
         "An independent written second source for the Satyagraha (Onmanorama's 2018 'Vaikom temple: the myth and "
         "the history' and News On AIR's centenary page were found but not opened)", "worded for readers"),
    ],
    "lokanarkavu-temple-memunda-vadakara": [
        ("replace", "Malayalam months and stars of the festivals (lead sources mention",
         "Malayalam month and star of the November-December festival",
         "the month and star of the Meenam festival are now a statement"),
        ("drop", "Star of the November festival", "the line reworded above says the same"),
    ],
    "tali-shiva-temple-kozhikode": [
        ("replace", "Malayalam months and stars for the festivals and for Revathi Pattathanam",
         "Malayalam months and stars for the festivals",
         "the month of Revathi Pattathanam is now a statement, and its star is listed separately"),
    ],
    "thirunavaya-navamukunda-temple": [("drop", "Epigraphic dating", SAME_AS_EARLIER)],
    "thirumandhamkunnu-bhagavathy-temple-angadipuram": [
        ("drop", "Origin tradition as the temple tells it", "the earlier line says the same"),
    ],
    "kalpathy-viswanatha-swamy-temple-palakkad": [
        ("drop", "Malayalam-calendar timing and duration of the Ratholsavam",
         "the length of the festival and the temples that take part are now a statement, and the month and star "
         "are listed separately"),
        ("drop", "Basis for the 1425 date", SAME_AS_EARLIER),
    ],
    "jainimedu-jain-temple-palakkad": [("drop", "Which Tirthankara", SAME_AS_EARLIER)],
    "manapullikavu-temple-east-yakkara-palakkad": [
        ("drop", "Malayalam-calendar timing of the Vela and its rituals",
         "the rituals are now a statement, and the month and star are listed separately"),
    ],
    "thrikkakkudi-rock-cut-cave-temple-kaviyoor": [
        ("drop", "A scholarly source for the dating (the academia.edu paper found",
         "the earlier line already lists the gap; the note about the paper that was found is for editors"),
    ],
    "sree-padmanabhaswamy-temple-thiruvananthapuram": [
        ("keep", "The gopuram: height, storeys and date", "The date of the gopuram",
         "the statement that is shown gives the height and the storeys; the one that gives a date rests on a "
         "source used only as a lead, and is hidden"),
        ("replace", "Content of the temple's own website (spst.in) was not attempted again this round",
         "Content of the temple's own website (spst.in), which has not been read", "worded for readers"),
    ],
    "sarkara-devi-temple-chirayinkeezhu": [
        ("drop", "Malayalam-script name of the temple and of the Kaliyoottu festival",
         "the researcher's line says the same, with what was found"),
    ],
    "vadakkumnathan-temple-thrissur": [("drop", "Koothambalam details", SAME_AS_EARLIER)],
    "arattupuzha-sree-sastha-temple-arattupuzha": [
        ("drop", "The star on which the pooram falls and the names of the participating temples",
         "the researcher lists the same two gaps separately"),
    ],
    "guruvayur-sree-krishna-temple-guruvayur": [
        ("drop", "Managing body from a fetched page: the Guruvayoor Devaswom Act 1978",
         "the earlier line already lists the gap; the pointer to the Act is for editors"),
    ],
    "sree-kurumba-bhagavathy-temple-kodungallur": [("drop", "The devaswom name", SAME_AS_EARLIER)],
    "thirunelli-temple-wayanad": [
        ("replace", "Inscriptions, copper plates or scholarly dating; the stone aqueduct",
         "Inscriptions, copper plates or scholarly dating",
         "the stone aqueduct and the cave shrine are now a statement, and Panchatheertham is listed separately"),
        ("drop", "Scholarly dating", "the line reworded above says the same"),
    ],
    "bathery-jain-temple-sulthan-bathery": [
        ("drop", "The Tirthankara", "the earlier line says the same"),
        ("drop", "ASI's own listing", SAME_AS_EARLIER),
    ],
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

# A managing body whose name a source page misspells, and the spelling it is stored under. The evidence for
# the statement keeps the page's own spelling.
ORG_SPELLING = {"Kumaranalloor Ooranma Dewasowm": "Kumaranalloor Ooranma Devaswom"}

def org_for(name: str) -> dict:
    base = re.sub(r"\s*\(.*\)\s*$", "", name).strip()
    if base in ORG_SPELLING:
        note(f"managing body {base!r} is stored as {ORG_SPELLING[base]!r}: the source page misspells the name, and "
             "the researcher's own statement uses the usual spelling")
        base = ORG_SPELLING[base]
    slug = slugify(base)
    if slug not in orgs:
        low = base.lower()
        kind = ("devaswom_board" if "devaswom board" in low else
                "temple_trust" if ("devaswom" in low or "trust" in low or "committee" in low) else "other")
        orgs[slug] = {"id": uid("org", slug), "slug": slug, "name_en": base, "kind": kind}
    return orgs[slug]

# A researcher's private label for a source: A-S2 in the first round, TVM-S10 in later ones.
# A label is swapped only when it is in that same file's own source list.
WORKER_REF = re.compile(r"\b[A-Z]{1,4}-S\d+\b")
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
# what later rounds noted about a source that an earlier round had already described
for key, pieces in late_notes.items():
    base = sources[key]["research_notes"] or ""
    for fname, text in pieces:
        text = public_refs(text, fname)
        if text and text not in base:
            base = (base + " | " + text).strip(" |")
    sources[key]["research_notes"] = base or None

def settle(slug: str, label: str, status: str, evidence: list[dict]) -> str:
    """Hold a statement's status to what its evidence can carry."""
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
        note(f"{slug}: {label} downgraded {original} -> {status} ({acc_n} independent accountable publishers)")
    return status

def read_evidence(slug: str, label: str, items, key_of, rnd: int, when: str) -> list[dict]:
    evidence, seen_e = [], set()
    for e in items or []:
        k = key_of(e.get("source"))
        if not k or not clean(e.get("summary")):
            continue
        if fetched_round.get(k, 99) > rnd:
            note(f"{slug}: {label} cited unopened source {sources[k]['code']}, evidence dropped")
            continue
        ek = (k, clean(e.get("locator")) or "")
        if ek in seen_e:
            continue
        seen_e.add(ek)
        quote = clean(e.get("quote"))
        evidence.append({"source": k, "locator": clean(e.get("locator")), "summary": clean(e["summary"]),
                         "supports": e.get("supports") is not False,
                         "quote": quote[:400] if quote else None,
                         "quote_lang": e.get("quote_lang") if e.get("quote_lang") in LANGS else None,
                         "accessed": when})
    return evidence

def build_site(fname: str, group: str, s: dict, rnd: int, when: str) -> dict | None:
    """One researched record from a first-round or second-round file, or None with a note saying why not."""
    def key_of(ref):
        k = ref_to_key.get((fname, ref)) if ref else None
        if ref and not k:
            note(f"{s.get('slug_hint')}: reference {ref} not found in source list")
        return k

    district = s.get("district")
    if district not in DISTRICTS:
        note(f"{s.get('slug_hint')}: unknown district '{district}', record skipped")
        return None
    slug = slugify(s.get("slug_hint") or s["names"][0]["name"])
    if slug in seen_slugs:
        note(f"{slug}: duplicate slug across files, second copy skipped")
        return None
    seen_slugs.add(slug)
    site_type = s.get("site_type") if s.get("site_type") in SITE_TYPES else "other"
    if rnd > 1 and slug in TYPE_OVERRIDES and TYPE_OVERRIDES[slug][0] != site_type:
        note(f"{slug}: type '{site_type}' in the research file changed to '{TYPE_OVERRIDES[slug][0]}' ({TYPE_OVERRIDES[slug][1]})")
        site_type = TYPE_OVERRIDES[slug][0]
    site = {"id": uid("site", slug), "slug": slug, "site_type": site_type, "district": district,
            "locality": clean(s.get("locality")), "group": group, "names": [], "deities": [], "festivals": [],
            "claims": [], "known_gaps": [clean(x) for x in (s.get("missing") or []) if clean(x)],
            "research_notes": clean(s.get("research_notes")), "summary_en": clean(s.get("summary_en")),
            "summary_ml": clean(s.get("summary_ml")), "location": None, "image": None, "org": None,
            "org_source": None, "round": rnd, "rounds": [rnd], "when": when,
            "detail": f"research-import group {group} {when}", "discovered_in": None, "discovery_note": None}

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
            return None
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
        if clean(d["name_en"]) in DEITY_REWRITES:
            (base, extra), form = DEITY_REWRITES[clean(d["name_en"])], None
        else:
            base, extra, form = canon_deity(d["name_en"])
        dslug = slugify(base)
        role = d.get("role")
        if role not in {"presiding", "subsidiary"}:
            if rnd > 1:
                # a sculpture or a mention is not a deity of the temple; it stays in the statements
                note(f"{slug}: '{clean(d['name_en'])}' is recorded as '{role}', not as a deity of the place; left out of the deity list")
                continue
            role = "subsidiary"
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
        evidence = read_evidence(slug, f"claim {i + 1}", c.get("evidence"), key_of, rnd, when)
        status = settle(slug, f"claim {i + 1}", status, evidence)
        site["claims"].append({"id": uid("claim", slug, str(i), statement[:80]), "type": ctype, "statement": statement,
                               "statement_ml": clean(c.get("statement_ml")), "status": status,
                               "conflict_note": clean(c.get("conflict_note")), "evidence": evidence,
                               "sort": CLAIM_TYPES.index(ctype) * 10 + min(i, 9), "round": rnd,
                               "detail": site["detail"]})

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
    site["notes_first"] = site["research_notes"]   # what this round alone would have stored
    return site

def read_candidates(fname: str, group: str, items, rnd: int, when: str) -> None:
    for c in items or []:
        name = clean(c.get("name"))
        district = c.get("district")
        if not name or district not in DISTRICTS:
            continue
        slug = slugify(name if district.lower() in name.lower() else f"{name} {district}")
        if slug in seen_slugs:
            continue
        seen_slugs.add(slug)
        k = ref_to_key.get((fname, c.get("seen_in")))
        opened = bool(k and fetched_round.get(k, 99) <= rnd)   # opened by this round, not by a later one
        candidates.append({"id": uid("site", slug), "slug": slug, "name": name, "name_ml": clean(c.get("name_ml")),
                           "district": district, "locality": clean(c.get("locality")),
                           "site_type": c.get("site_type") if c.get("site_type") in SITE_TYPES else "temple",
                           "source": k,
                           "note": ((clean(c.get("note")) or "") + ("" if opened else " [Lead from a search result; the page was not opened.]")).strip(),
                           "group": group, "round": rnd, "when": when,
                           "detail": f"research-import group {group} {when}", "research_notes": None})

# a candidate that is really one of the researched sites is not a new lead
def name_tokens(s: str) -> set[str]:
    stop_words = {"temple", "sree", "sri", "shri", "the", "of", "kavu", "devi", "swamy", "swami", "bhagavathy", "bhagavathi", "mahadeva", "shiva", "krishna"}
    return {t for t in re.split(r"[^a-z0-9]+", s.lower()) if len(t) > 3 and t not in stop_words}
# Leads that share a place name with a researched site but are a different place.
DISTINCT_CANDIDATES = {"Kaviyoor Mahadeva Temple"}  # the structural temple at Kaviyoor, not the rock-cut cave temple

def drop_leads_already_researched(rnd: int) -> None:
    """Leads of one round that are really a record already researched by that round."""
    global candidates
    kept = []
    for c in candidates:
        if c["round"] != rnd:
            kept.append(c)
            continue
        ct = set() if c["name"] in DISTINCT_CANDIDATES else name_tokens(c["name"])
        dup = next((s for s in sites if s["district"] == c["district"] and ct and
                    any(len(ct & name_tokens(n["name"])) >= max(1, min(2, len(ct))) for n in s["names"] if n["lang"] == "en")), None)
        if dup:
            note(f"candidate '{c['name']}' looks like researched site {dup['slug']}, not added as a lead")
        else:
            kept.append(c)
    candidates = kept

# ---- first round
for fname, data in raw.items():
    if round_of[fname] != 1:
        continue
    group = data.get("group", fname)
    data["candidates"] = public_refs(data.get("candidates") or [], fname)
    for s in public_refs(data.get("sites", []), fname):
        site = build_site(fname, group, s, 1, ROUND1_DATE)
        if site:
            sites.append(site)
    read_candidates(fname, group, data.get("candidates", []), 1, ROUND1_DATE)
drop_leads_already_researched(1)

# ---- second round: the first round's leads, looked at again
promoted: list[dict] = []        # for the report
not_promoted: list[dict] = []
for fname, data in raw.items():
    if round_of[fname] != 2:
        continue
    group = data.get("group") or fname
    when = clean(data.get("researched_on")) or stop(f"{fname}: no researched_on date")
    by_slug = {c["slug"]: c for c in candidates}
    for s in public_refs(data.get("sites", []), fname):
        lead_slug = clean(s.get("lead_slug"))
        cand = by_slug.get(lead_slug)
        if not cand or cand["round"] != 1:
            stop(f"{fname}: lead_slug {lead_slug!r} is not one of the first round's leads")
        # The record keeps the lead's identity (so nothing that points at the lead is orphaned) and takes
        # the researcher's slug. The lead's own slug is free again for the clash check that follows.
        seen_slugs.discard(cand["slug"])
        before = len(report)
        site = build_site(fname, group, s, 2, when)
        if site is None:
            stop(f"{fname}: lead {lead_slug} could not be made into a record: {report[before:] or 'no reason noted'}")
        site["id"] = cand["id"]
        site["discovered_in"], site["discovery_note"] = cand["source"], (cand["note"] or None)
        said = [f"Made into a record in the second research round ({when}) from the first-round lead {cand['slug']}."]
        if cand["name"] not in {n["name"] for n in site["names"] if n["lang"] == "en"}:
            said.append(f"Listed in the first round as \"{cand['name']}\"; the researcher did not keep that form of the name.")
        if cand["name_ml"] and not any(n["lang"] == "ml" and n["kind"] == "primary" for n in site["names"]):
            site["names"].append({"lang": "ml", "script": "Mlym", "name": cand["name_ml"], "kind": "primary",
                                  "found": True, "source": cand["source"]})
        if cand["source"]:
            said.append(f"First seen in {sources[cand['source']]['code']}.")
        if cand["note"]:
            said.append(f"First-round note: {cand['note']}")
        site["research_notes"] = "\n\n".join(x for x in (site["research_notes"], " ".join(said)) if x)
        site["notes_first"] = None   # the lead had no research note before
        candidates.remove(cand)
        del by_slug[lead_slug]
        sites.append(site)
        promoted.append({"slug": site["slug"], "lead": lead_slug, "status": site["status"], "held": site["slug"] in HOLD,
                         "district": site["district"], "claims": len(site["claims"])})
    for x in public_refs(data.get("leads_not_promoted") or [], fname):
        lead_slug = clean(x.get("lead_slug"))
        cand = by_slug.get(lead_slug)
        if not cand or cand["round"] != 1:
            stop(f"{fname}: leads_not_promoted names {lead_slug!r}, which is not one of the first round's leads")
        lines = [f"Second research round ({when}): looked at again and not made into a record."]
        if clean(x.get("tried")):
            lines.append("Tried: " + clean(x["tried"]))
        if clean(x.get("why")):
            lines.append("Why not: " + clean(x["why"]))
        cand["research_notes"] = "\n".join(lines)
        cand["when_noted"] = when
        not_promoted.append({"slug": cand["slug"], "name": cand["name"], "district": cand["district"], "why": clean(x.get("why")) or ""})
    data["candidates"] = public_refs(data.get("candidates") or [], fname)
    read_candidates(fname, group, data["candidates"], 2, when)
if ROUNDS >= 2:
    drop_leads_already_researched(2)
    untouched = [c["slug"] for c in candidates if c["round"] == 1 and not c["research_notes"]]
    if untouched:
        note(f"{len(untouched)} first-round lead(s) were not mentioned by the second round and stay as they were: " + ", ".join(untouched))

# ---- media round: more sources and outside resources for records that already exist
CLAIM_REF = re.compile(r"\bC(\d{2})\b")
RES_KINDS = {"video", "article", "photograph", "archive", "official", "other"}
RES_PROVIDERS = {"youtube", "vimeo", "internet_archive", "wikimedia_commons", "web"}
RES_PUBLISHERS = {"temple_or_devaswom", "government", "university", "cultural_institution", "news_media",
                  "independent_creator", "commercial", "unknown"}
RES_NATURES = {"educational", "documentary", "promotional", "devotional", "news", "unclassified"}
RES_TOPICS = ["history", "architecture", "deity", "festival", "ritual", "legend", "art_form", "visitor_information",
              "conservation", "inscription", "interview", "general"]
RES_SEEN = {"not_recorded", "provider_data_only", "title_only", "title_and_description", "seen_in_part", "seen_in_full"}
YOUTUBE_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

GAP_STOP = {"the", "and", "for", "from", "that", "with", "not", "any", "its", "are", "was", "were", "has", "have", "this",
            "than", "into", "own", "only", "none", "seen", "page", "pages", "source", "sources", "fetched", "temple",
            "temples", "which", "within", "sub", "where", "whether", "who", "what"}
KEEP_ALL_GAPS = re.compile(r"^(all (earlier|known) gaps remain|not researched in depth)", re.I)
PHOTO_GAP = re.compile(r"^(a |an )?(free[- ]licen[cs]e|freely[- ]licensed|wikimedia commons) image", re.I)

MEDIA_SEARCH_NOTE = re.compile(r"^no (news |freely[- ]licensed )?(video|commons (file|image))\b", re.I)

def gap_clauses(line: str) -> list[str]:
    """The clauses of one entry, split at semicolons that are not inside brackets."""
    out, depth, cur = [], 0, ""
    for ch in line:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if ch == ";" and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return [c.strip() for c in out if c.strip()]

def gap_head(line: str) -> str:
    return re.split(r" \(|:|;", line, maxsplit=1)[0].strip()

def gap_tokens(line: str) -> set[str]:
    return {t for t in re.split(r"[^a-z0-9]+", gap_head(line).lower()) if len(t) > 2 and t not in GAP_STOP}

def gap_norm(line: str) -> str:
    return re.sub(r"\s+", " ", line.strip().rstrip(".").lower())

def answers_gap(fills: str, old: str) -> bool:
    """A new statement answers an earlier gap in full: the researcher copied the gap, with no 'only' qualifier added."""
    if gap_norm(fills) == gap_norm(old):
        return True
    a, b = gap_tokens(fills), gap_tokens(old)
    if not a or not b or len(a & b) / len(a | b) < 0.6:
        return False
    return not re.search(r"\bonly\b", fills[len(gap_head(fills)):], re.I)

def same_gap(old: str, new: str) -> bool:
    """The researcher listed an earlier gap again, in new words."""
    a, b = gap_tokens(old), gap_tokens(new)
    if not a or not b:
        return gap_norm(old) == gap_norm(new)
    shared = len(a & b)
    if len(a) == 1:
        return a <= b
    return shared >= 2 and (shared / len(a) >= 0.6 or (len(b) >= 3 and shared / len(b) >= 0.75))

def generic_second_source_gap(line: str) -> bool:
    if not re.match(r"^(a second|an independent)\b", line, re.I) or "source" not in line.lower():
        return False
    m = re.search(r"\bfor (\w+)", gap_head(line), re.I)
    return not m or m.group(1).lower() == "any"

resources: list[dict] = []
resource_links: list[dict] = []
res_by_url: dict[str, dict] = {}
res_by_ref: dict[tuple[str, str], dict] = {}
media_log: dict[str, dict] = {}     # per record, for the report
used_holds: set = set()
used_notes: set = set()
used_corrections: set = set()
used_gap_edits: set = set()
site_by_slug = {s["slug"]: s for s in sites}
frozen_refs = json.load(open(CLAIM_REFS_FILE, encoding="utf-8"))["refs"] if ROUNDS >= 3 else {}

def published_date(value, precision):
    """(date, precision) from what a source states: a day, a month or only a year. Nothing is guessed."""
    value = clean(value)
    if not value:
        return None, None
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return value, "day"
    if re.fullmatch(r"\d{4}-\d{2}", value):
        return value + "-01", "month"
    if re.fullmatch(r"\d{4}", value):
        return value + "-01-01", "year"
    return None, None

for fname, data in raw.items():
    if round_of[fname] != 3:
        continue
    when = clean(data.get("researched_on")) or stop(f"{fname}: no researched_on date")
    if not DATE.match(when):
        stop(f"{fname}: researched_on {when!r} is not a date")
    tag = clean(data.get("round")) or "media"
    district = clean(data.get("district")) or fname
    for f in public_refs(data.get("site_findings") or [], fname):
        slug = clean(f.get("slug"))
        site = site_by_slug.get(slug)
        if not site or site["round"] != 1:
            stop(f"{fname}: findings for {slug!r}, which is not a first-round record")
        if "media" in site:
            stop(f"{fname}: {slug} has findings in two media-round files")
        first = [c for c in site["claims"] if c["round"] == 1]
        log = media_log[slug] = {"file": fname, "new": 0, "new_hidden": 0, "added": 0, "upgraded": [], "gained_hidden": [],
                                 "held": [], "cautions": [], "corrections": [], "position": None, "gaps": [],
                                 "resources": 0, "restricted": 0}
        site["media"] = log
        site["rounds"].append(3)

        def key_of(ref):
            k = ref_to_key.get((fname, ref)) if ref else None
            if ref and not k:
                note(f"{slug}: reference {ref} not found in source list")
            return k

        def claim_at(ref, where):
            m = re.fullmatch(r"C(\d{2})", ref or "")
            if not m or not (1 <= int(m.group(1)) <= len(first)):
                stop(f"{fname}: {slug}: {where} points at {ref!r}, which is not a statement of this record")
            c = first[int(m.group(1)) - 1]
            if frozen_refs.get(slug, {}).get(ref) != c["statement"][:80]:
                stop(f"{fname}: {slug}: {ref} no longer points at the statement the researcher saw ({where})")
            return c

        def spell_out(text):
            """C03 means nothing outside the research files: add the statement's opening words."""
            return CLAIM_REF.sub(lambda m: f"{m.group(0)} (\"{short(claim_at(m.group(0), 'a note')['statement'], 60)}\")", text)

        # more evidence for statements the first round made
        touched = []
        for a in f.get("added_evidence") or []:
            c = claim_at(clean(a.get("claim_ref")), "added evidence")
            got = read_evidence(slug, f"added evidence for {a.get('claim_ref')}", [a], key_of, 3, when)
            have = {(e["source"], e["locator"] or "") for e in c["evidence"]}
            for e in got:
                if (e["source"], e["locator"] or "") in have:
                    note(f"{slug}: {a.get('claim_ref')} already has evidence from {sources[e['source']]['code']} at that place; not added twice")
                    continue
                e["added"] = True
                c["evidence"].append(e)
                log["added"] += 1
                if c not in touched:
                    touched.append(c)
        for c in touched:
            ref = f"C{first.index(c) + 1:02d}"
            acc = {publisher_of(e["source"]) for e in c["evidence"] if e["supports"] and accountable(e["source"])}
            if c["status"] == "single_source" and len(acc) >= 2:
                c["status"] = "multi_source"
                log["upgraded"].append(ref)
                note(f"{slug}: {ref} now rests on {len(acc)} independent accountable publishers; single_source -> multi_source")
            elif c["status"] == "unverified" and acc:
                log["gained_hidden"].append(ref)
                note(f"{slug}: {ref} is hidden (unverified) and gained support in the media round; left hidden for an editor to decide")

        # corrections the researcher proposed
        for x in f.get("corrections") or []:
            ref = clean(x.get("claim_ref"))
            c = claim_at(ref, "a correction")
            k = key_of(x.get("source"))
            fix = CORRECTIONS.get((slug, ref))
            line = f"{ref} (\"{short(c['statement'], 60)}\"): {spell_out(clean(x.get('problem')) or '')}" + (f" [{sources[k]['code']}]" if k else "")
            if fix and x.get("source") in fix["contradicting"] and k:
                used_corrections.add((slug, ref))
                if (k, "") not in {(e["source"], e["locator"] or "") for e in c["evidence"]}:
                    c["evidence"].append({"source": k, "locator": None, "summary": fix["contradicting"][x["source"]],
                                          "supports": False, "quote": None, "quote_lang": None, "accessed": when, "added": True})
                if c["status"] in PUBLIC_STATUSES:
                    c["status"] = "disputed"
                c["conflict_note"] = fix["public_note"]
                log["corrections"].append(line + " Applied: the statement is now marked as one where sources differ.")
            else:
                log["corrections"].append(line + " Not applied: left for an editor.")

        # new statements
        new_claims = []
        for j, c in enumerate(f.get("new_claims") or []):
            statement = clean(c.get("statement"))
            if not statement or len(statement) < 10:
                continue
            label = f"new statement {j + 1}"
            ctype = c.get("type") if c.get("type") in CLAIM_TYPES else "other"
            status = c.get("status")
            if status not in ALLOWED_STATUSES:
                note(f"{slug}: {label} arrived as '{status}', stored as unverified")
                status = "unverified"
            evidence = read_evidence(slug, label, c.get("evidence"), key_of, 3, when)
            status = settle(slug, label, status, evidence)
            held = next((k for k in HOLD_CLAIMS if k[0] == slug and statement.startswith(k[1])), None)
            if held:
                used_holds.add(held)
                if status != "unverified":
                    note(f"{slug}: {label} held back as unverified ({HOLD_CLAIMS[held]})")
                status = "unverified"
                log["held"].append(f"\"{short(statement, 90)}\": {HOLD_CLAIMS[held]}.")
            raw_note, public_note = clean(c.get("conflict_note")), None
            if raw_note and status == "disputed":
                key = next((k for k in PUBLIC_NOTES if k[0] == slug and statement.startswith(k[1])), None)
                if key:
                    used_notes.add(key)
                    public_note = PUBLIC_NOTES[key]
                elif CLAIM_REF.search(raw_note):
                    stop(f"{fname}: {slug}: the note on a 'sources differ' statement mentions another statement by number. "
                         f"Write the reader's version into PUBLIC_NOTES: {statement[:60]!r}")
                else:
                    public_note = raw_note
            if raw_note and raw_note != public_note:
                log["cautions"].append(f"\"{short(statement, 90)}\": {spell_out(raw_note)}")
            claim = {"id": uid("claim", slug, tag, str(j), statement[:80]), "type": ctype, "statement": statement,
                     "statement_ml": clean(c.get("statement_ml")), "status": status, "conflict_note": public_note,
                     "evidence": evidence, "sort": CLAIM_TYPES.index(ctype) * 10 + min(len(first) + j, 9), "round": 3,
                     "detail": f"research-import {tag} {when}", "fills_gap": clean(c.get("fills_gap"))}
            new_claims.append(claim)
            log["new"] += 1
            log["new_hidden"] += status not in PUBLIC_STATUSES
        site["claims"] += new_claims

        # a map position, only for records a person has cleared for it
        for c in new_claims:
            m = COORD_STATEMENT.search(c["statement"]) if c["type"] == "location" else None
            if not m:
                continue
            lat, lng = float(m.group(1)), float(m.group(2))
            src = next((e["source"] for e in c["evidence"] if e["supports"] and accountable(e["source"])), None)
            if site["location"]:
                if abs(site["location"]["lat"] - lat) > 0.001 or abs(site["location"]["lng"] - lng) > 0.001:
                    log["position"] = f"A source gives {lat}, {lng}, which differs from the position on record. Not changed."
                    note(f"{slug}: a media-round statement gives coordinates that differ from the position on record; not changed")
            elif (slug in POSITION_FROM_STATEMENT and slug not in HOLD and c["status"] in PUBLIC_STATUSES and src
                  and 8.0 <= lat <= 13.0 and 74.5 <= lng <= 77.7):
                site["location"] = {"lat": round(lat, 6), "lng": round(lng, 6), "accuracy": "approximate",
                                    "method": "stated_in_source", "source": src}
                log["position"] = f"Taken from {sources[src]['code']}: {round(lat, 6)}, {round(lng, 6)}, stored as approximate."
                note(f"{slug}: map position taken from a statement that cites {sources[src]['code']} (approximate)")
            else:
                log["position"] = f"A source gives {lat}, {lng}. Not put on the map: this record is not on the list a person has cleared."
                note(f"{slug}: a source gives coordinates; not put on the map (the record is not on the cleared list)")

        # outside resources: always pending, never evidence
        for i, r in enumerate(f.get("resources") or []):
            url, title = clean(r.get("url")), clean(r.get("title"))
            if not url or not re.match(r"^https?://", url, re.I) or len(url) > 1000 or not title:
                note(f"{slug}: resource {i + 1} has no usable address or title, left out")
                continue
            provider = r.get("provider") if r.get("provider") in RES_PROVIDERS else "web"
            pref = clean(r.get("provider_ref"))
            if provider == "youtube":
                m = re.match(r"^https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})$", url)
                if not pref or not YOUTUBE_ID.match(pref) or not m or m.group(1) != pref:
                    note(f"{slug}: resource {i + 1} is marked YouTube but its address and video id do not agree, left out")
                    continue
            if pref and len(pref) > 200:
                pref = None
            hit = res_by_url.get(url.lower()) or (res_by_ref.get((provider, pref)) if pref else None)
            if hit is None:
                on, precision = published_date(r.get("published_on"), r.get("published_precision"))
                if clean(r.get("published_on")) and not on:
                    note(f"{slug}: resource {i + 1} has a publication date in a form not understood ({r.get('published_on')}); stored without a date")
                flag = clean(r.get("sensitivity_flag"))
                dur = r.get("duration_seconds")
                registered = code_to_key.get(clean(r.get("source_code")) or "")
                checked = clean(r.get("checked_on"))
                hit = {"id": uid("resource", url.lower()), "kind": r.get("kind") if r.get("kind") in RES_KINDS else "other",
                       "url": url, "provider": provider, "provider_ref": pref, "title": title[:300],
                       "title_language": r.get("title_language") if r.get("title_language") in LANGS else None,
                       "creator_name": (clean(r.get("creator_name")) or "")[:200] or None,
                       "creator_url": clean(r.get("creator_url")) if re.match(r"^https?://", clean(r.get("creator_url")) or "", re.I) else None,
                       "publisher_name": (clean(r.get("publisher_name")) or "")[:200] or None,
                       "publisher_type": r.get("publisher_type") if r.get("publisher_type") in RES_PUBLISHERS else "unknown",
                       "published_on": on, "published_precision": precision,
                       "language_codes": [l for l in (r.get("language_codes") or []) if isinstance(l, str) and re.fullmatch(r"[a-z]{2,3}", l)],
                       "duration_seconds": dur if isinstance(dur, int) and not isinstance(dur, bool) and 1 <= dur <= 172800 else None,
                       "nature": r.get("nature") if r.get("nature") in RES_NATURES else "unclassified",
                       "topics": [t for t in RES_TOPICS if t in (r.get("topics") or [])],
                       "embed_allowed": r.get("embed_allowed") if isinstance(r.get("embed_allowed"), bool) else None,
                       "licence": (clean(r.get("licence")) or "")[:200] or None,
                       "sensitivity": "restricted" if flag else "public",
                       "source": registered if registered in sources else None,
                       "checked_on": checked if checked and DATE.match(checked) else None,
                       "claims_to_check": ("\n".join("- " + clean(x) for x in (r.get("claims_to_check") or []) if clean(x)))[:4000] or None,
                       "content_seen": r.get("content_seen") if r.get("content_seen") in RES_SEEN else "not_recorded",
                       "rights_note": (clean(r.get("rights_note")) or "")[:1000] or None,
                       "sensitivity_note": flag[:1000] if flag else None,
                       "research_notes": (clean(r.get("why_useful")) or "")[:4000] or None,
                       "found_by": f"research import, {tag} ({district})"[:120], "first_site": slug}
                resources.append(hit)
                res_by_url[url.lower()] = hit
                if pref:
                    res_by_ref[(provider, pref)] = hit
                log["resources"] += 1
                log["restricted"] += bool(flag)
            wanted = [(slug, r.get("relevance") if r.get("relevance") in {"main_subject", "covers_in_part"} else "main_subject")]
            wanted += [(clean(x), "covers_in_part") for x in (r.get("also_relevant_to") or [])]
            for target, relevance in wanted:
                other = site_by_slug.get(target)
                if not other:
                    note(f"{slug}: resource {i + 1} is also said to concern {target!r}, which is not a record; that link is left out")
                    continue
                if any(l["site"] == other["id"] and l["resource"] == hit["id"] for l in resource_links):
                    continue
                resource_links.append({"site": other["id"], "site_slug": other["slug"], "resource": hit["id"],
                                       "relevance": relevance, "sort": (i + 1) * 10})

        # what is still not documented
        listed = [clean(x) for x in (f.get("gaps_remaining") or []) if clean(x)]
        old_gaps = list(site["known_gaps"])
        gap_edits = GAP_EDITS.get(slug, [])
        if any(KEEP_ALL_GAPS.match(x) for x in listed):
            gaps = old_gaps
        else:
            # One entry is one gap. A clause that points at a statement by its reference is an editor's
            # note and is left out; a note about the search for videos or images is kept for editors only.
            again = []
            for x in listed:
                part = "; ".join(c for c in gap_clauses(x) if not CLAIM_REF.search(c)).rstrip(".")
                if not part:
                    continue
                part = part[0].upper() + part[1:]
                if MEDIA_SEARCH_NOTE.match(part):
                    log["gaps"].append(f"Kept for editors only: \"{part}\" (about the search for videos and images, not about the place).")
                    continue
                again.append(part)
            fills = [(c["fills_gap"], c) for c in new_claims if c["fills_gap"] and c["status"] in PUBLIC_STATUSES]
            gaps = list(again)
            for g in old_gaps:
                by = next((c for fg, c in fills if answers_gap(fg, g)), None)
                as_new = next((n for n in again if same_gap(g, n)), None)
                kept = next((e for e in gap_edits if e[0] == "keep" and g.startswith(e[1])), None) if by else None
                if kept:
                    used_gap_edits.add((slug, kept[1]))
                    gaps.append(kept[2])
                    log["gaps"].append(f"Kept, although a new statement was offered as its answer: \"{g}\""
                                       + (f", now worded \"{kept[2]}\"" if kept[2] != g else "") + f" ({kept[3]}).")
                elif by:
                    log["gaps"].append(f"Answered, so dropped: \"{g}\" (by the new statement \"{short(by['statement'], 60)}\").")
                elif as_new:
                    if gap_norm(as_new) != gap_norm(g):
                        log["gaps"].append(f"Reworded by the researcher: \"{g}\" is now \"{as_new}\".")
                else:
                    gaps.append(g)
            for n in again:
                if not any(same_gap(g, n) for g in old_gaps):
                    log["gaps"].append(f"Added by the researcher: \"{n}\".")
        voices = {publisher_of(e["source"]) for c in site["claims"] if c["status"] in PUBLIC_STATUSES
                  for e in c["evidence"] if e["supports"] and accountable(e["source"])}
        final, seen_g = [], set()
        for g in gaps:
            if gap_norm(g) in seen_g:
                continue
            if site["image"] and PHOTO_GAP.match(g):
                log["gaps"].append(f"Dropped: \"{g}\" (the record has a photograph).")
                continue
            if len(voices) >= 2 and generic_second_source_gap(g):
                log["gaps"].append(f"Dropped: \"{g}\" (the record's statements now rest on {len(voices)} independent publishers).")
                continue
            seen_g.add(gap_norm(g))
            final.append(g)
        for e in gap_edits:
            if e[0] == "keep":
                continue
            hits = [g for g in final if g == e[1]] or [g for g in final if g.startswith(e[1])]
            if len(hits) != 1:
                stop(f"GAP_EDITS: {slug}: {e[1]!r} matches {len(hits)} lines of the list, not one")
            at = final.index(hits[0])
            used_gap_edits.add((slug, e[1]))
            if e[0] == "drop":
                del final[at]
                log["gaps"].append(f"Left out of the public list: \"{hits[0]}\" ({e[2]}).")
            elif e[0] == "replace":
                final[at] = e[2]
                log["gaps"].append(f"Reworded for readers: \"{hits[0]}\" is now \"{e[2]}\" ({e[3]}).")
            else:
                stop(f"GAP_EDITS: {slug}: unknown edit {e[0]!r}")
        if len({gap_norm(g) for g in final}) != len(final):
            stop(f"GAP_EDITS: {slug}: the edits leave the same line twice")
        site["known_gaps"] = final

        # staff notes: what the researcher did and said, kept after the first round's note
        parts = [f"Second research pass ({tag}, {district}), {when}."]
        if f.get("searched"):
            parts.append("Searched: " + "; ".join(clean(x) for x in f["searched"] if clean(x)) + ".")
        if clean(f.get("notes")):
            parts.append("Researcher's note: " + spell_out(clean(f["notes"])))
        for heading, key in (("Cautions on new statements, kept for editors and not shown to readers:", "cautions"),
                             ("Statements held back until an editor has checked them:", "held"),
                             ("Corrections the researcher proposed:", "corrections")):
            if log[key]:
                parts.append(heading + "\n" + "\n".join("- " + x for x in log[key]))
        if log["gained_hidden"]:
            parts.append("Hidden statements that gained support in this pass and are still hidden: " + ", ".join(log["gained_hidden"]) + ".")
        if log["position"]:
            parts.append("Map position: " + log["position"])
        if listed:
            parts.append("Gaps the researcher listed after this pass:\n" + "\n".join("- " + spell_out(x) for x in listed))
        if log["gaps"]:
            parts.append("What the import did to the public list of gaps:\n" + "\n".join("- " + x for x in log["gaps"]))
        site["research_notes"] = "\n\n".join(x for x in (site["research_notes"], "\n".join(parts)) if x)
        site["when"] = max(site["when"], when)

        publishable = [c for c in site["claims"] if c["status"] in PUBLIC_STATUSES]
        site["status"] = "in_research" if (slug in HOLD or not publishable) else "source_supported"

if ROUNDS >= 3:
    for table, used, what in ((HOLD_CLAIMS, used_holds, "HOLD_CLAIMS"), (PUBLIC_NOTES, used_notes, "PUBLIC_NOTES"),
                              (CORRECTIONS, used_corrections, "CORRECTIONS")):
        missing = [k for k in table if k not in used]
        if missing:
            stop(f"{what} names statements the research files no longer contain: {missing}")
    unused = [(k, e[1]) for k, edits in GAP_EDITS.items() for e in edits if (k, e[1]) not in used_gap_edits]
    if unused:
        stop(f"GAP_EDITS names lines the lists no longer contain: {unused}")


# ---- dates round: Malayalam names and festival dates for records that already exist
# Names and festival names join the record's own lists, so later runs keep them. Festival dates
# go to festival_occurrences, which the merge only adds to or updates; it never deletes a date.
OCC_STATUSES = {"expected", "source_documented", "awaiting_verification"}   # never authority_confirmed: that needs a person
OCC_BASES = {"published_source", "estimated_from_previous_year"}
occurrences: list[dict] = []
dates_log = {"names": 0, "names_normalised": 0, "festival_names": 0, "festivals_added": 0, "occurrences": Counter()}
for fname, data in raw.items():
    if round_of[fname] != 4:
        continue
    when = clean(data.get("researched_on")) or stop(f"{fname}: no researched_on date")
    def key4(ref, where):
        k = ref_to_key.get((fname, ref)) if ref else None
        if not k:
            stop(f"{fname}: {where}: source {ref!r} is not in the file's source list")
        if not sources[k]["was_fetched"]:
            stop(f"{fname}: {where}: source {ref!r} was not opened")
        if sources[k]["use_policy"] == "lead_only" or sources[k]["reliability"] not in {"high", "medium"}:
            stop(f"{fname}: {where}: source {ref!r} is not an accountable source")
        return k
    def site4(slug, where):
        site = site_by_slug.get(slug)
        if not site:
            stop(f"{fname}: {where}: {slug!r} is not a record")
        return site
    def fest4(site, name, where):
        f = next((f for f in site["festivals"] if f["name_en"] == name), None)
        if not f:
            stop(f"{fname}: {where}: {site['slug']} has no festival named {name!r}")
        return f
    for n in data.get("names") or []:
        site, name = site4(n["slug"], "name"), clean(n.get("name"))
        if n.get("lang") != "ml" or not name or not re.search("[ഀ-ൿ]", name):
            stop(f"{fname}: {n['slug']}: only Malayalam names in Malayalam script are read from this round")
        if any(x["lang"] == "ml" and x["kind"] == "primary" for x in site["names"]):
            stop(f"{fname}: {n['slug']} already has a Malayalam name")
        site["names"].append({"lang": "ml", "script": "Mlym", "name": name, "kind": "primary",
                              "found": bool(n.get("as_found_in_source")), "source": key4(n.get("source"), n["slug"])})
        dates_log["names"] += 1
        dates_log["names_normalised"] += 0 if n.get("as_found_in_source") else 1
        if 4 not in site["rounds"]:
            site["rounds"].append(4)
    for n in data.get("festival_names") or []:
        site = site4(n["slug"], "festival name")
        f = fest4(site, n["festival"], "festival name")
        name = clean(n.get("name_ml"))
        if f["name_ml"] and f["name_ml"] != name:
            stop(f"{fname}: {n['slug']}: {n['festival']!r} already has the Malayalam name {f['name_ml']!r}")
        key4(n.get("source"), n["slug"])
        if not f["name_ml"]:
            f["name_ml"] = name
            dates_log["festival_names"] += 1
    for n in data.get("new_festivals") or []:
        site = site4(n["slug"], "new festival")
        if any(f["name_en"] == n["name_en"] for f in site["festivals"]):
            stop(f"{fname}: {n['slug']} already has a festival named {n['name_en']!r}")
        site["festivals"].append({"id": uid("festival", site["slug"], "dates-round", n["name_en"]), "name_en": clean(n["name_en"]),
                                  "name_ml": clean(n.get("name_ml")), "timing": clean(n.get("timing")), "timing_note": None,
                                  "ml_month": None, "source": key4(n.get("source"), n["slug"])})
        dates_log["festivals_added"] += 1
    for o in data.get("occurrences") or []:
        where = f"{o['slug']} {o['festival']} {o['year']}"
        site = site4(o["slug"], where)
        f = fest4(site, o["festival"], where)
        status, basis = o.get("status"), o.get("basis")
        if status not in OCC_STATUSES or basis not in OCC_BASES:
            stop(f"{fname}: {where}: status {status!r} with basis {basis!r} is not accepted from research")
        if basis != "published_source" and status != "expected":
            stop(f"{fname}: {where}: an estimate can only be expected")
        for d in ("starts_on", "ends_on"):
            if o.get(d) and not DATE.match(o[d]):
                stop(f"{fname}: {where}: {d} {o[d]!r} is not a date")
        if not o.get("starts_on") and not clean(o.get("date_text")):
            stop(f"{fname}: {where}: no date and no wording")
        if o.get("ends_on") and (not o.get("starts_on") or o["ends_on"] < o["starts_on"]):
            stop(f"{fname}: {where}: the end is before the start")
        if o.get("starts_on") and not (o["year"] - 1 <= int(o["starts_on"][:4]) <= o["year"]):
            stop(f"{fname}: {where}: the start date is not in the festival year")
        occurrences.append({"id": uid("occurrence", site["slug"], f["id"], str(o["year"]), o.get("starts_on") or ""),
                            "festival": f["id"], "site": site["id"], "slug": site["slug"], "festival_name": f["name_en"],
                            "year": int(o["year"]), "starts_on": o.get("starts_on"), "ends_on": o.get("ends_on"),
                            "date_text": clean(o.get("date_text")), "status": status, "basis": basis,
                            "source": key4(o.get("source"), where), "note": clean(o.get("note")), "checked": when})
        dates_log["occurrences"][status] += 1
        if 4 not in site["rounds"]:
            site["rounds"].append(4)

# ---------------------------------------------------------------- last checks before anything is written
everything = sites + candidates
for what, values in (("slug", [x["slug"] for x in everything]), ("record id", [x["id"] for x in everything]),
                     ("statement id", [c["id"] for s in sites for c in s["claims"]]),
                     ("festival id", [f["id"] for s in sites for f in s["festivals"]]),
                     ("resource id", [r["id"] for r in resources]),
                     ("festival date id", [o["id"] for o in occurrences])):
    twice = [v for v, n in Counter(values).items() if n > 1]
    if twice:
        stop(f"the same {what} would be used twice: {twice[:5]}")
for s in sites:
    for c in s["claims"]:
        if c["status"] not in ALLOWED_STATUSES:
            stop(f"{s['slug']}: a statement ended with status {c['status']!r}")
        pairs = [(e["source"], e["locator"] or "") for e in c["evidence"]]
        if len(pairs) != len(set(pairs)):
            stop(f"{s['slug']}: the same evidence is attached twice to one statement")

# Research notes are not in the database's change log, so the import recognises its own earlier
# text by fingerprint and never overwrites a note a person has rewritten.
state = json.load(open(STATE_FILE, encoding="utf-8")) if os.path.exists(STATE_FILE) else {}
known_notes: dict[str, list[str]] = dict(state.get("site_research") or {})
for x in everything:
    marks = set(known_notes.get(x["id"], []))
    for text in (x.get("notes_first"), x.get("research_notes")):
        if text:
            marks.add(md5(text))
    x["notes_known"] = sorted(marks)
    if marks:
        known_notes[x["id"]] = sorted(marks)
if not args.out:
    json.dump({"note": "MD5 fingerprints of every research note the import has written for a record, by record id. "
                       "The import replaces a stored note only when its fingerprint is listed here. Only ever added to.",
               "site_research": known_notes},
              open(STATE_FILE, "w", encoding="utf-8"), indent=1, sort_keys=True)

# ---------------------------------------------------------------- write SQL
L: list[str] = []
w = L.append
w("-- GENERATED by scripts/build_research_import.py. Do not edit by hand.")
w("-- STAGING ONLY. A merge, not a replacement: safe to run again, and a second run changes nothing.")
w("-- Every row is origin = ai_assisted and unreviewed. Nothing here is human-verified.")
w(f"-- Rounds read: {ROUNDS}. Files: {', '.join(files)}")
w("-- Part 1 loads the state the research files describe into temporary tables.")
w("-- Part 2 (scripts/research_import_merge.sql) changes the database only where it differs.")

def sid(key):
    return q(sources[key]["id"]) if key else "null"

def stage(name: str, ddl: str, cols: list[str], rows: list[list[str]], extra: tuple[str, ...] = ()) -> None:
    w(f"create temp table pg_temp.{name} ({ddl}) on commit drop;")
    for i in range(0, len(rows), 100):
        w(f"insert into pg_temp.{name} ({', '.join(cols)}) values\n"
          + ",\n".join("(" + ", ".join(r) + ")" for r in rows[i:i + 100]) + ";")
    for line in extra:
        w(line)

stage("_i_sources",
      "id uuid primary key, code text not null unique check (code ~ '^KS-SRC-[0-9]{4,}$'), title text not null, "
      "publisher text, url text, bibliographic_reference text, language_codes text[] not null, category text not null, "
      "reliability text not null check (reliability in ('high', 'medium', 'low', 'unassessed')), reliability_reason text, "
      "use_policy text not null, usage_restrictions text, coverage text, accessed_on date, was_fetched boolean not null, "
      "lists_temples boolean not null, temple_list_note text, research_notes text",
      ["id", "code", "title", "publisher", "url", "bibliographic_reference", "language_codes", "category", "reliability",
       "reliability_reason", "use_policy", "usage_restrictions", "coverage", "accessed_on", "was_fetched", "lists_temples",
       "temple_list_note", "research_notes"],
      [[q(s["id"]), q(s["code"]), q(s["title"]), q(s["publisher"]), q(s["url"]), q(s["bibliographic_reference"]),
        qarr(s["language_codes"]), q(s["category"]), q(s["reliability"]), q(s["reliability_reason"]), q(s["use_policy"]),
        q(s["usage_restrictions"]), q(s["coverage"]), q(s["accessed_on"]), q(s["was_fetched"]), q(s["lists_temples"]),
        q(s["temple_list_note"]), q(s["research_notes"])] for s in sorted(sources.values(), key=lambda x: x["code"])],
      ("create unique index _i_sources_url on pg_temp._i_sources (lower(url));",))

stage("_i_orgs", "id uuid primary key, slug text not null unique, name_en text not null, kind text not null",
      ["id", "slug", "name_en", "kind"],
      [[q(o["id"]), q(o["slug"]), q(o["name_en"]), q(o["kind"])] for o in orgs.values()])

stage("_i_deities", "id uuid primary key, slug text not null unique, name_en text not null, name_local jsonb not null",
      ["id", "slug", "name_en", "name_local"],
      [[q(d["id"]), q(d["slug"]), q(d["name_en"]), qj({"ml": d["name_ml"]} if d["name_ml"] else {})] for d in deities.values()])

site_rows, name_rows, loc_rows, deity_rows, fest_rows = [], [], [], [], []
claim_rows, tr_rows, ev_rows, text_rows, media_rows = [], [], [], [], []
for s in sites:
    site_rows.append([q(s["id"]), q(s["slug"]), q(s["site_type"]), q(s["district"]), q(s["locality"]),
                      q(s["org"]["slug"] if s["org"] else None), sid(s["org_source"]), q(s["status"]), q(s["detail"]),
                      sid(s["discovered_in"]), q(s["discovery_note"]), qarr(s["known_gaps"]), q(s["research_notes"]),
                      q(s["when"] if s["research_notes"] else None), qarr(s["notes_known"])])
    for n in s["names"]:
        name_rows.append([q(s["id"]), q(n["lang"]), q(n["script"]), q(n["name"]), q(n["kind"]), q(n["found"]), sid(n["source"])])
    if s["location"]:
        l = s["location"]
        loc_rows.append([q(s["id"]), q(l["lat"]), q(l["lng"]), q(l["accuracy"]), q(l["method"]), sid(l["source"])])
    for d in s["deities"]:
        deity_rows.append([q(s["id"]), q(d["deity"]), q(d["role"]), q(d["local_name"]),
                           qj({"ml": d["local_ml"]} if d["local_ml"] else {}), sid(d["source"]), q(d["note"])])
    for f in s["festivals"]:
        fest_rows.append([q(f["id"]), q(s["id"]), q(f["name_en"]), qj({"ml": f["name_ml"]} if f["name_ml"] else {}),
                          q(f["timing"]), q(f["ml_month"]), sid(f["source"])])
    for c in s["claims"]:
        claim_rows.append([q(c["id"]), q(s["id"]), q(c["type"]), q(c["statement"]), q(c["status"]), q(c["conflict_note"]),
                           q(c["detail"]), q(c["sort"])])
        if c["statement_ml"]:
            tr_rows.append([q(c["id"]), q(c["statement_ml"])])
        for e in c["evidence"]:
            ev_rows.append([q(c["id"]), sid(e["source"]), q(e["locator"]), q(e["summary"]), q(e["supports"]), q(e["quote"]),
                            q(e["quote_lang"]), q(e["accessed"])])
    if s["summary_en"]:
        text_rows.append([q(s["id"]), "'en'", q(s["summary_en"]), "'original'"])
    if s["summary_ml"]:
        text_rows.append([q(s["id"]), "'ml'", q(s["summary_ml"]), "'machine_translation'"])
    if s["image"]:
        im = s["image"]
        # moderation stays at its default, pending: visible in the research preview only, until an editor approves it
        media_rows.append([q(s["id"]), q(im["url"]), q(im["page"]), q(im["author"]), q(im["licence"]), q(im["licence_url"]),
                           q(im.get("alt")), sid(im["source"])])
for c in candidates:
    site_rows.append([q(c["id"]), q(c["slug"]), q(c["site_type"]), q(c["district"]), q(c["locality"]), "null", "null",
                      "'candidate'", q(c["detail"]), sid(c["source"]), q(c["note"] or None), "'{}'::text[]",
                      q(c["research_notes"]), q(c.get("when_noted") if c["research_notes"] else None), qarr(c["notes_known"])])
    name_rows.append([q(c["id"]), "'en'", "'Latn'", q(c["name"]), "'primary'", "true", sid(c["source"])])
    if c["name_ml"]:
        name_rows.append([q(c["id"]), "'ml'", "'Mlym'", q(c["name_ml"]), "'primary'", "true", sid(c["source"])])

stage("_i_sites",
      "id uuid primary key, slug text not null unique, site_type text not null, district text not null, locality text, "
      "org_slug text, org_source_id uuid, "
      "status text not null check (status in ('candidate', 'in_research', 'source_supported')), "
      "origin_detail text not null check (origin_detail like 'research-import%'), discovered_in_source_id uuid, "
      "discovery_note text, known_gaps text[] not null, research_notes text, last_researched_on date, "
      "notes_known text[] not null",
      ["id", "slug", "site_type", "district", "locality", "org_slug", "org_source_id", "status", "origin_detail",
       "discovered_in_source_id", "discovery_note", "known_gaps", "research_notes", "last_researched_on", "notes_known"],
      site_rows)
stage("_i_names",
      "site_id uuid not null, language_code text not null, script text not null, name text not null, "
      "kind text not null check (kind in ('primary', 'alternate', 'historical', 'colloquial', 'transliteration')), "
      "as_found boolean not null, source_id uuid, primary key (site_id, language_code, name)",
      ["site_id", "language_code", "script", "name", "kind", "as_found", "source_id"], name_rows,
      ("create unique index _i_names_one_primary on pg_temp._i_names (site_id, language_code) where kind = 'primary';",))
stage("_i_locations",
      "site_id uuid primary key, lat numeric(9,6) not null, lng numeric(9,6) not null, accuracy text not null, "
      "method text not null, source_id uuid",
      ["site_id", "lat", "lng", "accuracy", "method", "source_id"], loc_rows)
stage("_i_site_deities",
      "site_id uuid not null, deity_slug text not null, role text not null check (role in ('presiding', 'subsidiary')), "
      "local_name text, local_name_local jsonb not null, source_id uuid, note text, primary key (site_id, deity_slug, role)",
      ["site_id", "deity_slug", "role", "local_name", "local_name_local", "source_id", "note"], deity_rows)
stage("_i_festivals",
      "id uuid primary key, site_id uuid not null, name_en text not null, name_local jsonb not null, timing_text text, "
      "ml_month smallint, source_id uuid",
      ["id", "site_id", "name_en", "name_local", "timing_text", "ml_month", "source_id"], fest_rows)
stage("_i_occurrences",
      "id uuid primary key, site_festival_id uuid not null, site_id uuid not null, year smallint not null, starts_on date, "
      "ends_on date, date_text text, status text not null check (status in ('expected', 'source_documented', 'awaiting_verification')), "
      "basis text not null check (basis in ('published_source', 'estimated_from_previous_year')), source_id uuid not null, "
      "status_note text, last_checked_on date not null",
      ["id", "site_festival_id", "site_id", "year", "starts_on", "ends_on", "date_text", "status", "basis", "source_id",
       "status_note", "last_checked_on"],
      [[q(o["id"]), q(o["festival"]), q(o["site"]), q(o["year"]), q(o["starts_on"]), q(o["ends_on"]), q(o["date_text"]),
        q(o["status"]), q(o["basis"]), sid(o["source"]), q(o["note"]), q(o["checked"])] for o in occurrences])
stage("_i_claims",
      "id uuid primary key, site_id uuid not null, claim_type text not null, statement text not null, "
      "status text not null check (status in ('multi_source', 'single_source', 'traditional_account', 'disputed', 'unverified')), "
      "conflict_note text, origin_detail text not null check (origin_detail like 'research-import%'), sort_order smallint not null",
      ["id", "site_id", "claim_type", "statement", "status", "conflict_note", "origin_detail", "sort_order"], claim_rows)
stage("_i_translations", "claim_id uuid primary key, statement text not null", ["claim_id", "statement"], tr_rows)
stage("_i_evidence",
      "claim_id uuid not null, source_id uuid not null, locator text, summary text not null, supports boolean not null, "
      "quote text, quote_language text, accessed_on date",
      ["claim_id", "source_id", "locator", "summary", "supports", "quote", "quote_language", "accessed_on"], ev_rows,
      ("create unique index _i_evidence_once on pg_temp._i_evidence (claim_id, source_id, coalesce(locator, ''));",))
stage("_i_texts",
      "site_id uuid not null, language_code text not null, body text not null, text_origin text not null, "
      "primary key (site_id, language_code)",
      ["site_id", "language_code", "body", "text_origin"], text_rows)
stage("_i_media",
      "site_id uuid primary key, url text not null, source_page_url text not null, author text not null, "
      "licence text not null, licence_url text, alt_text text, source_id uuid",
      ["site_id", "url", "source_page_url", "author", "licence", "licence_url", "alt_text", "source_id"], media_rows)

stage("_i_resources",
      "id uuid primary key, kind text not null, url text not null, provider text not null, provider_ref text, "
      "title text not null, title_language text, creator_name text, creator_url text, publisher_name text, "
      "publisher_type text not null, published_on date, published_precision text, language_codes text[] not null, "
      "duration_seconds integer, nature text not null, topics text[] not null, embed_allowed boolean, licence text, "
      "sensitivity text not null check (sensitivity in ('public', 'restricted')), source_id uuid, checked_on date",
      ["id", "kind", "url", "provider", "provider_ref", "title", "title_language", "creator_name", "creator_url",
       "publisher_name", "publisher_type", "published_on", "published_precision", "language_codes", "duration_seconds",
       "nature", "topics", "embed_allowed", "licence", "sensitivity", "source_id", "checked_on"],
      [[q(r["id"]), q(r["kind"]), q(r["url"]), q(r["provider"]), q(r["provider_ref"]), q(r["title"]), q(r["title_language"]),
        q(r["creator_name"]), q(r["creator_url"]), q(r["publisher_name"]), q(r["publisher_type"]), q(r["published_on"]),
        q(r["published_precision"]), qarr(r["language_codes"]), q(r["duration_seconds"]), q(r["nature"]), qarr(r["topics"]),
        q(r["embed_allowed"]), q(r["licence"]), q(r["sensitivity"]), sid(r["source"]), q(r["checked_on"])] for r in resources],
      ("create unique index _i_resources_url on pg_temp._i_resources (lower(url));",))
stage("_i_resource_notes",
      "resource_id uuid primary key, claims_to_check text, content_seen text not null, rights_note text, "
      "sensitivity_note text, research_notes text, found_by text",
      ["resource_id", "claims_to_check", "content_seen", "rights_note", "sensitivity_note", "research_notes", "found_by"],
      [[q(r["id"]), q(r["claims_to_check"]), q(r["content_seen"]), q(r["rights_note"]), q(r["sensitivity_note"]),
        q(r["research_notes"]), q(r["found_by"])] for r in resources])
stage("_i_site_resources",
      "site_id uuid not null, resource_id uuid not null, relevance text not null, sort_order smallint not null, "
      "primary key (site_id, resource_id)",
      ["site_id", "resource_id", "relevance", "sort_order"],
      [[q(l["site"]), q(l["resource"]), q(l["relevance"]), q(l["sort"])] for l in resource_links])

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
stage("_i_settings", "key text primary key, value jsonb not null, description text, is_public boolean not null",
      ["key", "value", "description", "is_public"],
      [["'home_hero_sites'", qj(hero_sites),
        q("Records whose main photograph may open the home page, in order of preference. The first one that has a photograph is used."),
        "true"]])

merge = open(MERGE_SQL, encoding="utf-8").read()
sql = "\n".join(L) + "\n\n" + merge
# The preview runs the whole import and then stops with an error that carries the counts, which undoes
# every change. It is how the numbers are checked on staging before anything is really applied.
preview = sql + """
do $ks$
declare v jsonb;
begin
  select value into v from public.app_settings where key = 'last_research_import';
  raise exception 'KSIMPORT %', jsonb_build_object(
    'before', v -> 'before',
    'after', (v -> 'after') - 'statements_by_status' - 'resources_by_state',
    'changes', v -> 'changes',
    'not_touched', v -> 'not_touched')::text;
end $ks$;
"""
if len(preview) > SQL_LIMIT:
    stop(f"the import is {len(preview)} characters, over the {SQL_LIMIT} the staging inbox accepts; it has to be split")

if args.out:
    os.makedirs(args.out, exist_ok=True)
    open(os.path.join(args.out, "research_import.sql"), "w", encoding="utf-8").write(sql)
    open(os.path.join(args.out, "research_import_preview.sql"), "w", encoding="utf-8").write(preview)
    status_c = Counter(c["status"] for s in sites for c in s["claims"])
    print(f"rounds {ROUNDS}: {len(sites)} records, {len(candidates)} leads, {sum(status_c.values())} statements, "
          f"{len(sources)} sources, {len(resources)} resources, {len(resource_links)} links; "
          f"{len(sql)} characters written to {args.out}")
    sys.exit(0)

os.makedirs(os.path.dirname(OUT_SQL), exist_ok=True)
open(OUT_SQL, "w", encoding="utf-8").write(sql)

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
        "known_gaps": s["known_gaps"], "researched_in_rounds": s["rounds"], "origin": "ai_assisted", "review": "unreviewed"})
json.dump({"generated_from": files, "note": "AI-assisted research, not human-reviewed.",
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
links_of = defaultdict(list)
for l in resource_links:
    links_of[l["resource"]].append(l["site_slug"] + ("" if l["relevance"] == "main_subject" else " (in part)"))
with open(os.path.join(EXPORT, "outside_resources.csv"), "w", newline="", encoding="utf-8") as fh:
    cw = csv.writer(fh)
    cw.writerow(["records", "kind", "provider", "provider_ref", "title", "title_language", "url", "creator", "publisher",
                 "publisher_type", "published_on", "published_precision", "languages", "duration_seconds", "nature", "topics",
                 "embed_allowed", "licence", "sensitivity", "sensitivity_note", "content_seen", "rights_note",
                 "claims_to_check", "why_useful"])
    for r in resources:
        cw.writerow(["; ".join(links_of[r["id"]]), r["kind"], r["provider"], r["provider_ref"] or "", r["title"],
                     r["title_language"] or "", r["url"], r["creator_name"] or "", r["publisher_name"] or "",
                     r["publisher_type"], r["published_on"] or "", r["published_precision"] or "",
                     ",".join(r["language_codes"]), r["duration_seconds"] or "", r["nature"], ",".join(r["topics"]),
                     "" if r["embed_allowed"] is None else r["embed_allowed"], r["licence"] or "", r["sensitivity"],
                     r["sensitivity_note"] or "", r["content_seen"], r["rights_note"] or "",
                     (r["claims_to_check"] or "").replace("\n", " "), r["research_notes"] or ""])

by_d = Counter(s["district"] for s in sites)
cand_d = Counter(c["district"] for c in candidates)
status_c = Counter(c["status"] for s in sites for c in s["claims"])
site_c = Counter(s["status"] for s in sites)
lines = ["# Research import report", "", "Generated by `scripts/build_research_import.py`. All content is AI-assisted and unreviewed.", "",
         f"- Raw files: {', '.join(files)}",
         f"- Sources: {len(sources)} ({sum(1 for s in sources.values() if s['was_fetched'])} opened, {sum(1 for s in sources.values() if not s['was_fetched'])} unopened leads kept private)",
         f"- Researched sites: {len(sites)} ({site_c['source_supported']} source-supported, {site_c['in_research']} kept in research and hidden)",
         f"- Candidates (leads only): {len(candidates)}",
         f"- Claims: {sum(status_c.values())} " + ", ".join(f"{k} {v}" for k, v in status_c.most_common()),
         f"- Sites with a Malayalam name seen in a source: {sum(1 for s in sites if any(n['lang'] == 'ml' and n['found'] for n in s['names']))}; with a Malayalam name normalised by the researcher: {sum(1 for s in sites if any(n['lang'] == 'ml' and not n['found'] for n in s['names']))}",
         f"- Sites with coordinates: {sum(1 for s in sites if s['location'])}; with a licensed image: {sum(1 for s in sites if s['image'])}",
         f"- Outside resources: {len(resources)}, all arriving pending ({sum(1 for r in resources if r['sensitivity'] == 'restricted')} marked restricted), with {len(resource_links)} links to records", "",
         "| District | Researched sites | Candidates |", "|---|---|---|"]
lines += [f"| {d} | {by_d.get(d, 0)} | {cand_d.get(d, 0)} |" for d in DISTRICTS]
head_n = len(lines)

if promoted or not_promoted:
    lines += ["", "## Second round: the first round's leads", "",
              f"{len(promoted)} leads became records ({sum(1 for p in promoted if p['status'] == 'source_supported')} can be shown in the preview, "
              f"{sum(1 for p in promoted if p['status'] != 'source_supported')} are kept hidden). {len(not_promoted)} were looked at again and stay leads.", "",
              "| Record | Was the lead | District | Statements | State |", "|---|---|---|---|---|"]
    lines += [f"| {p['slug']} | {p['lead']} | {p['district']} | {p['claims']} | "
              f"{'held for a person to decide' if p['held'] else ('shown in the preview' if p['status'] == 'source_supported' else 'in research, no publishable statement')} |"
              for p in promoted]
    lines += ["", "Leads that stay hidden, with the researcher's reason:", ""]
    lines += [f"- {n['slug']} ({n['district']}): {n['why']}" for n in not_promoted]
    lines += ["", "Records held for a person to decide:", ""] + [f"- {slug}: {why}" for slug, why in HOLD.items() if slug in site_by_slug or any(p["slug"] == slug for p in promoted)]

if media_log:
    tot = Counter()
    for log in media_log.values():
        for k in ("new", "new_hidden", "added", "resources", "restricted"):
            tot[k] += log[k]
    lines += ["", "## Media round: existing records", "",
              f"{len(media_log)} records. {tot['new']} new statements ({tot['new_hidden']} of them hidden), "
              f"{tot['added']} further pieces of evidence for earlier statements, "
              f"{sum(len(l['upgraded']) for l in media_log.values())} earlier statements now resting on two independent publishers, "
              f"{tot['resources']} outside resources ({tot['restricted']} restricted).", "",
              "| Record | New statements | Hidden | Added evidence | Resources | Restricted |", "|---|---|---|---|---|---|"]
    lines += [f"| {slug} | {l['new']} | {l['new_hidden']} | {l['added']} | {l['resources']} | {l['restricted']} |" for slug, l in media_log.items()]
    for heading, key in (("Statements held back until an editor has checked them", "held"),
                         ("Corrections the researchers proposed", "corrections"),
                         ("Cautions on new statements, kept for editors and not shown to readers", "cautions")):
        rows = [(slug, x) for slug, l in media_log.items() for x in l[key]]
        if rows:
            lines += ["", f"### {heading}", ""] + [f"- {slug}: {x}" for slug, x in rows]
    rows = [(slug, l["position"]) for slug, l in media_log.items() if l["position"]]
    if rows:
        lines += ["", "### Map positions", ""] + [f"- {slug}: {x}" for slug, x in rows]
    rows = [(slug, ", ".join(l["upgraded"])) for slug, l in media_log.items() if l["upgraded"]]
    if rows:
        lines += ["", "### Earlier statements that now rest on two independent publishers", ""] + [f"- {slug}: {x}" for slug, x in rows]
    rows = [(slug, ", ".join(l["gained_hidden"])) for slug, l in media_log.items() if l["gained_hidden"]]
    if rows:
        lines += ["", "### Hidden statements that gained support and stay hidden", ""] + [f"- {slug}: {x}" for slug, x in rows]
    lines += ["", "### The public list of gaps (\"Not yet documented\")", "",
              "Each record's list after this round. Where the researcher wrote that all earlier gaps remain, the list is unchanged.", ""]
    for slug, l in media_log.items():
        lines += [f"**{slug}**", ""] + [f"- {g}" for g in site_by_slug[slug]["known_gaps"]] + [""]
        if l["gaps"]:
            lines += ["Changes:", ""] + [f"- {x}" for x in l["gaps"]] + [""]
    if resources:
        kinds = Counter((r["kind"], r["provider"]) for r in resources)
        lines += ["### Outside resources", "", "All arrive pending. None is shown to readers until an editor approves it, and none is evidence for a statement.", "",
                  "| Kind | Provider | Count |", "|---|---|---|"]
        lines += [f"| {k} | {p} | {n} |" for (k, p), n in sorted(kinds.items())]
        lines += ["", "Restricted on arrival, with the researcher's reason:", ""]
        lines += [f"- {r['first_site']}: \"{r['title']}\" ({r['url']}): {r['sensitivity_note']}" for r in resources if r["sensitivity"] == "restricted"]

all_festivals = [(s, f) for s in sites for f in s["festivals"]]
with_month = [(s, f) for s, f in all_festivals if f["ml_month"]]
lines += ["", "## Festivals and Malayalam months", "",
          f"{len(with_month)} of {len(all_festivals)} festival rows have a Malayalam month, read from the source's own timing wording. "
          "Where the wording names two months, the first is stored. The rest have no month, because their source gives none.", "",
          f"{sum(1 for _, f in all_festivals if f['timing'] is None)} rows have no timing stored, because the source gives none. The research note for each is shown in brackets.", "",
          "| Site | Festival | Month stored | Source wording |", "|---|---|---|---|"]
lines += [f"| {s['slug']} | {f['name_en']} | {ML_MONTHS[f['ml_month'] - 1][0] if f['ml_month'] else ''} | {(f['timing'] or '[no timing: ' + (f['timing_note'] or 'none given') + ']').replace('|', '/')} |" for s, f in all_festivals]
if occurrences or dates_log["names"]:
    lines += ["", "## Dates round: Malayalam names and festival dates", "",
              f"- Malayalam names added: {dates_log['names']} ({dates_log['names_normalised']} turned from an inflected form on the page into the plain name, so stored as not exactly as found).",
              f"- Festival names in Malayalam added: {dates_log['festival_names']}. Festivals added: {dates_log['festivals_added']}.",
              f"- Festival dates: {len(occurrences)} ({', '.join(f'{k} {v}' for k, v in sorted(dates_log['occurrences'].items()))}). None is confirmed by the authority; that takes a reviewer.", "",
              "| Site | Festival | Year | Dates | Status | Source |", "|---|---|---|---|---|---|"]
    lines += [f"| {o['slug']} | {o['festival_name']} | {o['year']} | {(o['starts_on'] or '') + ('–' + o['ends_on'] if o['ends_on'] else '')}{' (' + o['date_text'] + ')' if o['date_text'] else ''} | {o['status']} | {sources[o['source']]['code']} |".replace('|  (', '| (') for o in occurrences]
lines += ["", "## Automatic corrections and flags", ""] + ([f"- {r}" for r in report] or ["- None."])
open(os.path.join(EXPORT, "import_report.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
print("\n".join(lines[:head_n]))
print(f"flags: {len(report)}; sql: {os.path.getsize(OUT_SQL)} bytes, {len(L)} statements before the merge; new source codes: {new_codes}")
