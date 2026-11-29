// One Panchangam day: sunrise to the next sunrise at a reference location.
import { KS_DRIK_LAHIRI_V1, DEFAULT_LOCATION, type Convention, type ReferenceLocation } from './convention.ts';
import { spans, spanAt, type Span, type SpanKind } from './spans.ts';
import { sunrise, sunset } from './sun.ts';
import { malayalamDate, type MalayalamDate } from './kerala.ts';
import { addDays, istClock, nazhika, weekdayIndex } from './time.ts';
import { karanaName, NAKSHATRAS, tithiName, WEEKDAYS, YOGAS } from './names.ts';

export interface DayElement {
  kind: SpanKind;
  number: number;
  nameEn: string;
  nameMl?: string;
  startMs: number;
  endMs: number;
  /** End time as IST clock time, and as a date when it is not today */
  endIst: string;
  endDate: string;
  /** End time counted from this day's sunrise */
  endNazhika: string;
  /** True when the span also covers the next sunrise (an adhika / repeated element) */
  coversNextSunrise: boolean;
}

export interface Provenance {
  convention: string;
  method: string;
  library: string;
  location: { code: string; latitude: number; longitude: number };
  timeZone: string;
  generatedAt: string;
  /** Nothing calculated is verified until a reviewer compares it with a source and approves it. */
  validationStatus: 'calculated';
}

export interface PanchangDay {
  date: string;
  weekday: { en: string; ml: string };
  sunriseMs: number;
  sunsetMs: number;
  sunriseIst: string;
  sunsetIst: string;
  malayalam: MalayalamDate;
  /** The element current at sunrise, which names the day */
  tithi: DayElement;
  nakshatra: DayElement;
  yoga: DayElement;
  karana: DayElement;
  /** Elements that begin and end between this sunrise and the next (kshaya: they touch no sunrise) */
  skipped: DayElement[];
  /** Every element between this sunrise and the next, in order */
  all: Record<'tithi' | 'nakshatra' | 'yoga' | 'karana', DayElement[]>;
  provenance: Provenance;
}

function name(kind: SpanKind, n: number): { en: string; ml?: string } {
  switch (kind) {
    case 'tithi': { const t = tithiName(n); return { en: t.en, ml: t.ml }; }
    case 'nakshatra': return NAKSHATRAS[n - 1];
    case 'yoga': return { en: YOGAS[n - 1] };
    case 'karana': return { en: karanaName(n) };
    default: return { en: String(n) };
  }
}

export function panchangDay(
  date: string,
  loc: ReferenceLocation = DEFAULT_LOCATION,
  conv: Convention = KS_DRIK_LAHIRI_V1,
  generatedAt: Date = new Date(),
): PanchangDay {
  const rise = sunrise(date, loc, conv);
  const set = sunset(date, loc, conv);
  const nextRise = sunrise(addDays(date, 1), loc, conv);
  const element = (s: Span): DayElement => ({
    kind: s.kind,
    number: s.number,
    nameEn: name(s.kind, s.number).en,
    nameMl: name(s.kind, s.number).ml,
    startMs: s.startMs,
    endMs: s.endMs,
    endIst: istClock(s.endMs),
    endDate: new Date(s.endMs + 330 * 60_000).toISOString().slice(0, 10),
    endNazhika: nazhika(rise, s.endMs).text,
    coversNextSunrise: s.startMs <= nextRise && s.endMs > nextRise,
  });
  const kinds = ['tithi', 'nakshatra', 'yoga', 'karana'] as const;
  const all = {} as PanchangDay['all'];
  const current = {} as Record<(typeof kinds)[number], DayElement>;
  const skipped: DayElement[] = [];
  for (const kind of kinds) {
    const list = spans(kind, rise, nextRise, conv).filter((s) => s.endMs > rise && s.startMs < nextRise);
    const at = spanAt(list, rise);
    if (!at) throw new Error(`No ${kind} at sunrise on ${date}`);
    all[kind] = list.map(element);
    current[kind] = element(at);
    if (kind !== 'karana') for (const s of list) if (s.startMs > rise && s.endMs <= nextRise) skipped.push(element(s));
  }
  const wd = WEEKDAYS[weekdayIndex(date)];
  return {
    date,
    weekday: { en: wd.en, ml: wd.ml },
    sunriseMs: rise,
    sunsetMs: set,
    sunriseIst: istClock(rise),
    sunsetIst: istClock(set),
    malayalam: malayalamDate(date, loc, conv),
    ...current,
    skipped,
    all,
    provenance: provenance(loc, conv, generatedAt),
  };
}

export function provenance(loc: ReferenceLocation, conv: Convention, generatedAt: Date = new Date()): Provenance {
  return {
    convention: conv.code,
    method: `drik; Lahiri ayanamsa ${conv.ayanamsaAtEpoch} deg at JD ${conv.ayanamsaEpochJd} with nutation; sunrise at centre altitude ${conv.sunriseAltitude.toFixed(4)} deg; month rule ${conv.monthStartRule}; Ekadashi rule ${conv.ekadashiRule}`,
    library: `${conv.library.name} ${conv.library.version}`,
    location: { code: loc.code, latitude: loc.latitude, longitude: loc.longitude },
    timeZone: conv.timeZone,
    generatedAt: generatedAt.toISOString(),
    validationStatus: 'calculated',
  };
}
