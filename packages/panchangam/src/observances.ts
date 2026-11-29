// Calculated observance dates. Every result is a candidate for editorial review, never a verified date:
// temples and printed Panchangams can follow other rules, and the editor's desk records the published date.
import { KS_DRIK_LAHIRI_V1, DEFAULT_LOCATION, type Convention, type EkadashiRule, type ReferenceLocation } from './convention.ts';
import { spans, spanAt, type Span } from './spans.ts';
import { sunrise, sunset } from './sun.ts';
import { addDays, istDateOf, istMidnight } from './time.ts';

export interface ObservanceDate {
  type: 'ekadashi' | 'pradosham' | 'pournami' | 'amavasya' | 'shashti';
  date: string;
  tithi: number;
  paksha: 'shukla' | 'krishna';
  /** How the date was chosen */
  basis: string;
  /** Set when the tithi touches no sunrise (kshaya) or covers two sunrises (adhika) */
  note?: 'tithi-skipped' | 'tithi-covers-two-sunrises';
  /** Dates the other recognised rules would give, when any differ */
  alternatives?: Partial<Record<EkadashiRule, string>>;
}

const paksha = (n: number) => (n <= 15 ? 'shukla' : 'krishna') as 'shukla' | 'krishna';

/** The civil date whose Panchangam day (sunrise to sunrise) contains an instant. */
function panchangDateOf(ms: number, loc: ReferenceLocation, conv: Convention): string {
  const d = istDateOf(ms);
  return ms < sunrise(d, loc, conv) ? addDays(d, -1) : d;
}

/** Civil dates in [first, last] whose sunrise falls inside a span. */
function sunriseDates(s: Span, loc: ReferenceLocation, conv: Convention): string[] {
  const out: string[] = [];
  for (let d = panchangDateOf(s.startMs, loc, conv); ; d = addDays(d, 1)) {
    const r = sunrise(d, loc, conv);
    if (r >= s.endMs) break;
    if (r >= s.startMs) out.push(d);
  }
  return out;
}

function tithiSpans(from: string, to: string, numbers: number[], conv: Convention): Span[] {
  return spans('tithi', istMidnight(from), istMidnight(addDays(to, 1)), conv).filter((s) => numbers.includes(s.number));
}

const inRange = (d: string, from: string, to: string) => d >= from && d <= to;

/** Ekadashi under one rule, with the other rules' dates as alternatives. */
export function ekadashiDates(
  from: string, to: string,
  loc: ReferenceLocation = DEFAULT_LOCATION, conv: Convention = KS_DRIK_LAHIRI_V1,
  rule: EkadashiRule = conv.ekadashiRule,
): ObservanceDate[] {
  const out: ObservanceDate[] = [];
  const all = spans('tithi', istMidnight(addDays(from, -3)), istMidnight(addDays(to, 4)), conv);
  for (const s of all.filter((x) => x.number === 11 || x.number === 26)) {
    const rises = sunriseDates(s, loc, conv);
    const base = rises[0] ?? panchangDateOf(s.startMs, loc, conv);
    const byRule: Record<EkadashiRule, string> = {
      // Ekadashi current at sunrise; when it touches no sunrise, the day in which it falls.
      sunrise: base,
      // Ekadashi at sunrise, but Dashami must not touch arunodaya (96 min before sunrise).
      arunodaya: (() => {
        const aruna = sunrise(base, loc, conv) - conv.arunodayaMinutes * 60_000;
        const at = spanAt(all, aruna);
        return at && at.number === s.number - 1 ? addDays(base, 1) : base;
      })(),
      // Ekadashi still current six nazhika (144 min) after sunrise.
      'six-nazhika': (() => {
        for (let d = panchangDateOf(s.startMs, loc, conv); d <= addDays(base, 1); d = addDays(d, 1)) {
          const t = sunrise(d, loc, conv) + 144 * 60_000;
          if (t >= s.startMs && t < s.endMs) return d;
        }
        return base;
      })(),
    };
    const date = byRule[rule];
    if (!inRange(date, from, to)) continue;
    const alternatives: ObservanceDate['alternatives'] = {};
    for (const r of Object.keys(byRule) as EkadashiRule[]) if (r !== rule && byRule[r] !== date) alternatives[r] = byRule[r];
    out.push({
      type: 'ekadashi', date, tithi: s.number, paksha: paksha(s.number), basis: `ekadashi-rule:${rule}`,
      ...(rises.length === 0 ? { note: 'tithi-skipped' as const } : rises.length > 1 ? { note: 'tithi-covers-two-sunrises' as const } : {}),
      ...(Object.keys(alternatives).length ? { alternatives } : {}),
    });
  }
  return out;
}

/** Pournami and Amavasya: the day with the tithi at sunrise (the first, when it covers two); the day in which it falls when skipped. */
export function moonDays(from: string, to: string, loc: ReferenceLocation = DEFAULT_LOCATION, conv: Convention = KS_DRIK_LAHIRI_V1): ObservanceDate[] {
  return sunriseTithiDays(from, to, [15, 30], loc, conv).map((o) => ({ ...o, type: o.tithi === 15 ? 'pournami' : 'amavasya' }));
}

/** Shukla Shashti at sunrise (provisional rule; Skanda Shashti practice varies). */
export function shashtiDays(from: string, to: string, loc: ReferenceLocation = DEFAULT_LOCATION, conv: Convention = KS_DRIK_LAHIRI_V1): ObservanceDate[] {
  return sunriseTithiDays(from, to, [6], loc, conv).map((o) => ({ ...o, type: 'shashti' }));
}

function sunriseTithiDays(from: string, to: string, numbers: number[], loc: ReferenceLocation, conv: Convention): ObservanceDate[] {
  const out: ObservanceDate[] = [];
  for (const s of tithiSpans(addDays(from, -3), addDays(to, 3), numbers, conv)) {
    const rises = sunriseDates(s, loc, conv);
    const date = rises[0] ?? panchangDateOf(s.startMs, loc, conv);
    if (!inRange(date, from, to)) continue;
    out.push({
      type: 'pournami', date, tithi: s.number, paksha: paksha(s.number), basis: 'tithi-at-sunrise',
      ...(rises.length === 0 ? { note: 'tithi-skipped' as const } : rises.length > 1 ? { note: 'tithi-covers-two-sunrises' as const } : {}),
    });
  }
  return out;
}

/** Pradosham: Trayodashi current at sunset (provisional rule, pending editorial decision). */
export function pradoshamDays(from: string, to: string, loc: ReferenceLocation = DEFAULT_LOCATION, conv: Convention = KS_DRIK_LAHIRI_V1): ObservanceDate[] {
  const list = spans('tithi', istMidnight(addDays(from, -1)), istMidnight(addDays(to, 2)), conv);
  const out: ObservanceDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const at = spanAt(list, sunset(d, loc, conv));
    if (at && (at.number === 13 || at.number === 28)) {
      out.push({ type: 'pradosham', date: d, tithi: at.number, paksha: paksha(at.number), basis: 'trayodashi-at-sunset' });
    }
  }
  return out;
}
