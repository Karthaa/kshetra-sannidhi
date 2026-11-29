# Places listed in OpenStreetMap

The founder chose on 29 November 2026 to show Kerala's temples from OpenStreetMap now, as "listed, not yet documented", and to document them through research rounds over time.

## What is shown

`/listed` lists each place by the name OpenStreetMap's volunteers gave it, its district and a link to it on openstreetmap.org, with "Send what you know", which opens the contribution form with the place's name and OpenStreetMap reference in the subject. The map can also show them, as hollow circles, when the reader switches it on. Nothing about a listed place is checked or presented as fact, and the page says the list is not complete.

## Licence

The data is © OpenStreetMap contributors, available under the Open Database Licence 1.0 (https://www.openstreetmap.org/copyright). The derived files below are offered under the same licence. Every page that shows them credits OpenStreetMap and links to that page.

## Source extracts

Downloaded on 29 November 2026 from the Overpass API on the founder's PC (the cloud sandbox cannot reach it). The raw files are kept in the project folder (`kshetra-sannidhi/osm/`), not in the repository.

| File | Query | Size | SHA-256 |
| --- | --- | --- | --- |
| `osm-kerala-hindu-places.json` | `area["ISO3166-2"="IN-KL"]["admin_level"="4"]->.k; nwr(area.k)["amenity"="place_of_worship"]["religion"="hindu"]; out center tags;` | 2,764,658 | `e6f94ab5ff6d548577ee757e41108a519720c0f7b15d4c6a956c28d53fbfafb9` |
| `osm-kerala-districts.json` | `area["ISO3166-2"="IN-KL"]["admin_level"="4"]->.k; rel(area.k)["boundary"="administrative"]["admin_level"="5"]; out geom;` | 2,019,738 | `a6ffa4acd06f67eea89db3ad9c075023a7dfa53512194b33745d9c9fa15a54cb` |

Both queries start with `[out:json][timeout:240];`. Use `out geom;` for the districts: `out geom tags;` returns no outlines.

## Building

```
python3 -I scripts/build_osm_listed.py --places osm-kerala-hindu-places.json --districts osm-kerala-districts.json \
  --records site_cards.json --fetched-on 2026-11-29
```

`site_cards.json` is the public `site_cards` view of staging (slug, names, position, district, deity). The script writes `apps/web/src/data/osm-listed.json` (the page) and `apps/web/public/data/osm-listed-points.json` (the map, fetched only when switched on).

Result on 29 November 2026: 11,187 elements; 1,856 without a name and 154 named only "Temple" or the like are left out; 340 are the same place mapped twice; 63 are places this site already documents (named in the file and linked from the page); 8,774 are listed. Every one fell inside a district outline.

Matching to documented records: within 500 m with at least half of the distinctive words in common (over the longer name, allowing for spelling variants), or within 2.5 km with all of them; never when the two names name different deities. All 63 matches were read by hand on 29 November 2026.

## Later

Moving the list into the staging database (for example, so editors can promote a listed place to a candidate record) is a database change and must be explained to the founder before it is made.
