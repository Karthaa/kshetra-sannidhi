# @kshetra-sannidhi/panchangam

The one calculation engine for the Malayalam calendar and Kerala Panchangam. The site's build,
a future JSON endpoint and any future app use this package, so there is one calculation system.

Status: research stage. Nothing it produces is verified. Every result carries its provenance
(convention, method, library and version, place, time zone, generation time) and the status
`calculated`. A date becomes approved for display only when a reviewer records a decision in
the database (`pc_reviews`, migration 0008).

## Convention KS-Drik-Lahiri-v1

- Drik (modern ephemeris) positions from astronomy-engine 2.1.19 (MIT licence).
- Lahiri (Chitrapaksha) ayanamsa: 23.245524743 deg at 1956-03-21 (the Swiss Ephemeris value),
  IAU 2006 general precession, plus nutation in longitude.
- Sunrise and sunset: Sun's centre at -47 arcmin (upper limb, refraction 31', semi-diameter 16'),
  as the Rashtriya Panchang defines them.
- Kerala month rule A: if the sankramam falls before three fifths of daytime, that day is day 1;
  otherwise the next day. The sunset rule is computed alongside and reported when it differs.
- Ekadashi: arunodaya rule (Dashami must not touch the 96 minutes before sunrise). The sunrise
  and six-nazhika rules are computed and reported as alternatives.
- Reference place Thrissur (10.5276 N, 76.2144 E); Thiruvananthapuram and Kasaragod available. IST.

## Use

```ts
import { panchangDay, ekadashiDates, malayalamDate } from '@kshetra-sannidhi/panchangam';
const day = panchangDay('2026-11-21');           // Thrissur, KS-Drik-Lahiri-v1
day.malayalam;                                    // { year: 1202, monthEn: 'Vrischikam', day: 5, ... }
day.tithi.nameEn, day.tithi.endIst;               // 'Ekadashi', '06:32' (next morning)
ekadashiDates('2026-11-01', '2026-11-30');        // with alternatives under the other rules
```

## Checks

```
npm test            # node --test, Node 22.18 or later
npm run typecheck
npm run calibrate   # scores the ayanamsa against the Rashtriya Panchang fixture
```

`test/fixtures/rashtriya-panchang-2026-27.txt` holds values read from the Rashtriya Panchang
2026-27 (Positional Astronomy Centre, IMD) for comparison only. It is copyright material and is
never shown on the site or loaded into the database for display.

Provisional rules, pending editorial decision: Pradosham (Trayodashi at sunset), Shashti
(Shukla Shashti at sunrise), Pournami and Amavasya (tithi at sunrise). Malayalam spellings are
drafts with no native-speaker review.
