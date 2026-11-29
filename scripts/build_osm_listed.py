#!/usr/bin/env python3
"""Build the list of Kerala places of worship that OpenStreetMap lists and this site has not documented.

Inputs (public OpenStreetMap extracts, downloaded through the Overpass API; see research/osm/README.md):
  --places     JSON from: nwr(area Kerala)["amenity"="place_of_worship"]["religion"="hindu"]; out center tags;
  --districts  JSON from: rel(area Kerala)["boundary"="administrative"]["admin_level"="5"]; out geom;
  --records    JSON list of this site's public records (slug, name_en, name_ml, lat, lng, district_slug)

Output: apps/web/src/data/osm-listed.json and apps/web/public/data/osm-listed-points.json.

Nothing here is a fact checked by this site: a name and a position are what OpenStreetMap's volunteers
recorded. The data is © OpenStreetMap contributors, available under the Open Database Licence 1.0, and the
derived files are offered under the same licence.
"""
from __future__ import annotations

import argparse
import difflib
import hashlib
import json
import math
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PAGE = ROOT / "apps/web/src/data/osm-listed.json"
OUT_POINTS = ROOT / "apps/web/public/data/osm-listed-points.json"

DISTRICTS = {
    "Thiruvananthapuram": "thiruvananthapuram", "Kollam": "kollam", "Pathanamthitta": "pathanamthitta",
    "Alappuzha": "alappuzha", "Kottayam": "kottayam", "Idukki": "idukki", "Ernakulam": "ernakulam",
    "Thrissur": "thrissur", "Palakkad": "palakkad", "Malappuram": "malappuram", "Kozhikode": "kozhikode",
    "Wayanad": "wayanad", "Kannur": "kannur", "Kasaragod": "kasaragod",
}

MALAYALAM = re.compile(r"[ഀ-ൿ]")
# Words that say what a place is rather than which place it is.
GENERIC_WORDS = {
    "sri", "sree", "shri", "shree", "temple", "temples", "kshetram", "kshethram", "kshetra", "kshethra", "kovil",
    "koil", "hindu", "devasthanam", "devaswom", "devaswam", "mandir", "mandiram", "shrine", "the", "of", "and",
    "maha", "bhagavathi", "bhagavathy", "devi", "siva", "shiva", "vishnu", "krishna", "ayyappa", "ganapathi",
    "ganesh", "subramanya", "kavu", "kaavu", "sannidhi", "nada", "amma", "swamy", "swami",
    "ക്ഷേത്രം", "ശ്രീ", "കാവ്", "ദേവീ", "ഭഗവതി", "ക്ഷേത്ര",
}
# Words that name the deity, grouped so that two spellings or two names of one deity agree. A listed
# place whose name names one deity is not the documented place of another deity close by.
DEITY_WORDS = {
    "shiva": ["siva", "shiva", "mahadeva", "mahadevar", "mahadevan", "sivan", "shivan"],
    "vishnu": ["vishnu", "mahavishnu", "narayana", "narasimha", "krishna", "sreekrishna", "krishnaswamy", "sreekrishnaswamy", "perumal", "vamana", "vamanamoorthy"],
    "devi": ["bhagavathi", "bhagavathy", "bhagavati", "bagavathy", "bagavathi", "devi", "durga", "bhadrakali", "kali", "kurumba", "lakshmi", "parvathi", "annapoorneswari", "annapurneshwari", "rajarajeswari"],
    "sastha": ["ayyappa", "ayyappan", "sastha", "shasta", "sasta", "sreedharma"],
    "ganapathi": ["ganapathi", "ganapati", "ganesh", "ganesha", "mahaganapathi", "vinayaka"],
    "subrahmanya": ["subramanya", "subrahmanya", "subramanian", "subrahmanyaswami", "murugan", "muruga"],
    "rama": ["rama", "ramaswamy", "sreerama"],
    "muthappan": ["muthappan"],
    "parabrahmam": ["parabrahma", "parabrahmam"],
}
DEITY_OF_WORD = {w: k for k, ws in DEITY_WORDS.items() for w in ws}
DEITY_OF_SLUG = {
    "shiva": "shiva", "vishnu": "vishnu", "krishna": "vishnu", "perumal": "vishnu", "venkatachalapathy": "vishnu", "vallabha": "vishnu",
    "bhagavathy": "devi", "bhadrakali": "devi", "durga": "devi", "vana-durga": "devi", "kali": "devi", "kannagi": "devi", "parvathy": "devi",
    "rajarajeswari": "devi", "annapoorneswari": "devi", "chandeswary": "devi", "saraswati": "devi",
    "ayyappa": "sastha", "sastha": "sastha", "bala-sastha": "sastha", "ganesha": "ganapathi", "subrahmanya": "subrahmanya",
    "muthappan": "muthappan", "rama": "rama", "lakshmana": "rama", "bharata": "rama", "parabrahmam": "parabrahmam",
}
GENERIC_WORDS |= set(DEITY_OF_WORD)

GENERIC_NAMES = {"temple", "hindu temple", "kshetram", "kshethram", "kovil", "shrine", "kavu", "ക്ഷേത്രം", "അമ്പലം", "കാവ്", "mandir"}


def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    return re.sub(r"[^\wഀ-ൿ]+", " ", s).strip()


def alike(a: str, b: str) -> bool:
    """Two spellings of one word, as transliteration varies: Kottukkal and Kottukal, Bagavathy and Bhagavathy."""
    return a == b or (min(len(a), len(b)) >= 5 and difflib.SequenceMatcher(None, a, b).ratio() >= 0.85)


def tokens(s: str) -> set[str]:
    return {t for t in norm(s).split() if len(t) > 1 and not any(alike(t, g) for g in GENERIC_WORDS)}


def deities(name: str) -> set[str]:
    return {DEITY_OF_WORD[w] for t in norm(name).split() for w in DEITY_OF_WORD if alike(t, w)}


def shared(a: set[str], b: set[str]) -> int:
    return sum(1 for x in a if any(alike(x, y) for y in b))


def km(a: tuple[float, float], b: tuple[float, float]) -> float:
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def rings(relation: dict) -> list[list[tuple[float, float]]]:
    """Join a boundary relation's outer ways into closed rings of (lat, lon)."""
    parts = [[(p["lat"], p["lon"]) for p in m["geometry"]] for m in relation.get("members", [])
             if m.get("type") == "way" and m.get("role") in ("outer", "") and m.get("geometry")]
    out: list[list[tuple[float, float]]] = []
    while parts:
        ring = parts.pop(0)
        changed = True
        while ring[0] != ring[-1] and changed:
            changed = False
            for i, p in enumerate(parts):
                if p[0] == ring[-1]:
                    ring += p[1:]
                elif p[-1] == ring[-1]:
                    ring += p[::-1][1:]
                elif p[-1] == ring[0]:
                    ring = p[:-1] + ring
                elif p[0] == ring[0]:
                    ring = p[::-1][:-1] + ring
                else:
                    continue
                parts.pop(i)
                changed = True
                break
        if len(ring) >= 4:
            out.append(ring)
    return out


def inside(pt: tuple[float, float], ring: list[tuple[float, float]]) -> bool:
    y, x = pt
    hit = False
    for (y1, x1), (y2, x2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def nearest_vertex_km(pt: tuple[float, float], ring: list[tuple[float, float]]) -> float:
    return min(km(pt, v) for v in ring[:: max(1, len(ring) // 400)])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--places", required=True)
    ap.add_argument("--districts", required=True)
    ap.add_argument("--records", required=True)
    ap.add_argument("--fetched-on", required=True, help="date the extracts were downloaded, YYYY-MM-DD")
    args = ap.parse_args()

    raw_places = Path(args.places).read_bytes()
    raw_districts = Path(args.districts).read_bytes()
    places = json.loads(raw_places)["elements"]
    districts = json.loads(raw_districts)["elements"]
    records = json.loads(Path(args.records).read_text())

    shapes = []
    for d in districts:
        name = d.get("tags", {}).get("name")
        slug = DISTRICTS.get(name)
        if not slug:
            raise SystemExit(f"unknown district in the extract: {name!r}")
        rs = rings(d)
        if not rs:
            raise SystemExit(f"no outline for {name}: was the query run with 'out geom;'?")
        shapes.append((slug, rs))
    if {s for s, _ in shapes} != set(DISTRICTS.values()):
        raise SystemExit("the extract does not hold all fourteen districts")

    def district_of(pt):
        for slug, rs in shapes:
            if any(inside(pt, r) for r in rs):
                return slug, False
        # On the coast or a river mouth the point can fall just outside every outline.
        best = min(((min(nearest_vertex_km(pt, r) for r in rs), slug) for slug, rs in shapes))
        return (best[1], True) if best[0] <= 5 else (None, True)

    counts = {"elements": len(places), "no_name": 0, "generic_name": 0, "duplicates": 0, "outside_kerala": 0,
              "documented_here": 0, "nearest_district": 0}
    kept = []
    for e in places:
        t = e.get("tags", {})
        lat, lon = (e["lat"], e["lon"]) if e["type"] == "node" else (e.get("center", {}).get("lat"), e.get("center", {}).get("lon"))
        if lat is None:
            continue
        name = (t.get("name") or "").strip()
        en = (t.get("name:en") or "").strip() or (name if name and not MALAYALAM.search(name) else "")
        ml = (t.get("name:ml") or "").strip() or (name if MALAYALAM.search(name) else "")
        if not en and not ml:
            counts["no_name"] += 1
            continue
        # A name that only says what the place is ("Temple", "ക്ഷേത്രം") does not say which place it is.
        if all(not n or norm(n) in GENERIC_NAMES for n in (en, ml)):
            counts["generic_name"] += 1
            continue
        kept.append({"id": f"{e['type'][0]}{e['id']}", "type": e["type"], "osm": e["id"], "en": en or None, "ml": ml or None,
                     "lat": round(lat, 5), "lng": round(lon, 5), "tags": len(t)})

    # The same place mapped twice (a point and an outline, say): same name within 200 m.
    kept.sort(key=lambda p: (-(p["type"] != "node"), -p["tags"]))
    unique = []
    for p in kept:
        key = norm(p["en"] or p["ml"])
        if any(norm(q["en"] or q["ml"]) == key and km((p["lat"], p["lng"]), (q["lat"], q["lng"])) < 0.2 for q in unique):
            counts["duplicates"] += 1
            continue
        unique.append(p)

    # Places this site already documents: close by, with a name that shares its distinctive words.
    documented = [r for r in records if r.get("lat") is not None]
    out = []
    matched = []
    for p in unique:
        pt = (p["lat"], p["lng"])
        mine = tokens(p["en"] or "") | tokens(p["ml"] or "")
        hit = None
        for r in documented:
            d = km(pt, (r["lat"], r["lng"]))
            if d > 2.5:
                continue
            theirs = tokens(r.get("name_en") or "") | tokens(r.get("name_ml") or "")
            mine_deity = deities(p["en"] or "")
            their_deity = deities(r.get("name_en") or "") | ({DEITY_OF_SLUG[r["deity_slug"]]} if r.get("deity_slug") in DEITY_OF_SLUG else set())
            if mine_deity and their_deity and not (mine_deity & their_deity):
                continue
            # Shared distinctive words over the longer name, so a shared village name alone is not enough.
            share = shared(mine, theirs) / max(len(mine), len(theirs)) if mine and theirs else 0
            if (d <= 0.5 and share >= 0.5) or (d <= 2.5 and share >= 0.99):
                hit = r["slug"]
                break
        if hit:
            counts["documented_here"] += 1
            matched.append({"id": p["id"], "slug": hit})
            continue
        district, guessed = district_of(pt)
        if district is None:
            counts["outside_kerala"] += 1
            continue
        if guessed:
            counts["nearest_district"] += 1
        out.append({"id": p["id"], "en": p["en"], "ml": p["ml"], "lat": p["lat"], "lng": p["lng"], "d": district})

    order = list(DISTRICTS.values())
    out.sort(key=lambda p: (order.index(p["d"]), norm(p["en"] or p["ml"])))
    by_district = {s: sum(1 for p in out if p["d"] == s) for s in order}
    meta = {
        "source": "OpenStreetMap",
        "licence": "ODbL-1.0",
        "licence_url": "https://www.openstreetmap.org/copyright",
        "attribution": "© OpenStreetMap contributors",
        "fetched_on": args.fetched_on,
        "query": 'nwr(area["ISO3166-2"="IN-KL"])["amenity"="place_of_worship"]["religion"="hindu"]',
        "places_sha256": hashlib.sha256(raw_places).hexdigest(),
        "districts_sha256": hashlib.sha256(raw_districts).hexdigest(),
        "counts": {**counts, "listed": len(out)},
        "by_district": by_district,
        "documented_here": matched,
    }
    OUT_PAGE.parent.mkdir(parents=True, exist_ok=True)
    OUT_PAGE.write_text(json.dumps({"meta": meta, "places": out}, ensure_ascii=False, separators=(",", ":")) + "\n")
    OUT_POINTS.parent.mkdir(parents=True, exist_ok=True)
    OUT_POINTS.write_text(json.dumps([[p["id"], p["en"] or p["ml"], p["lat"], p["lng"]] for p in out], ensure_ascii=False, separators=(",", ":")) + "\n")
    print(json.dumps(meta["counts"], indent=1))
    print(json.dumps(by_district))
    print(OUT_PAGE.stat().st_size, OUT_POINTS.stat().st_size)


if __name__ == "__main__":
    main()
