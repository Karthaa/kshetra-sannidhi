// Malayalam (Kollavarsham) solar calendar: month beginnings from the Sun's entry into each
// nirayana rasi (sankramam), and the Kollavarsham year.
import type { Convention, ReferenceLocation } from './convention.ts';
import { spans } from './spans.ts';
import { sunrise, sunset } from './sun.ts';
import { addDays, istDateOf, istMidnight } from './time.ts';
import { MALAYALAM_MONTHS } from './names.ts';

export interface MonthStart {
  /** 1 = Chingam ... 12 = Karkidakam */
  month: number;
  rasi: number;
  sankramamMs: number;
  /** Civil date of day 1 */
  firstDay: string;
  /** Kollavarsham year the month belongs to */
  year: number;
  /** Civil date of day 1 under the other rule, when it differs */
  alternative?: { rule: 'sunset' | 'three-fifths-daytime'; firstDay: string };
}

const monthOfRasi = (rasi: number): number => ((rasi - 4 + 12) % 12) + 1;

function firstDayUnder(rule: 'sunset' | 'three-fifths-daytime', sankMs: number, loc: ReferenceLocation, conv: Convention): string {
  // The Panchangam day runs sunrise to sunrise: find the civil date whose sunrise precedes the sankramam.
  let d = istDateOf(sankMs);
  if (sankMs < sunrise(d, loc, conv)) d = addDays(d, -1);
  const rise = sunrise(d, loc, conv), set = sunset(d, loc, conv);
  const cut = rule === 'sunset' ? set : rise + ((set - rise) * 3) / 5;
  return sankMs <= cut ? d : addDays(d, 1);
}

const cache = new Map<string, MonthStart[]>();

/** Month beginnings whose sankramam falls in [fromYear-01-01 - 40 days, toYear-12-31]. */
export function monthStarts(fromYear: number, toYear: number, loc: ReferenceLocation, conv: Convention): MonthStart[] {
  const key = `${fromYear}-${toYear}-${loc.code}-${conv.code}-${conv.ayanamsaAtEpoch}-${conv.monthStartRule}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const start = istMidnight(`${fromYear}-01-01`) - 40 * 86_400_000;
  const end = istMidnight(`${toYear + 1}-01-01`);
  const other = conv.monthStartRule === 'sunset' ? 'three-fifths-daytime' : 'sunset';
  const out = spans('rasi', start, end, conv).map((s) => {
    const firstDay = firstDayUnder(conv.monthStartRule, s.startMs, loc, conv);
    const alt = firstDayUnder(other, s.startMs, loc, conv);
    const month = monthOfRasi(s.number);
    const gy = Number(firstDay.slice(0, 4));
    // Kollavarsham year begins on Chingam 1 (August); Chingam 1202 began in 2026.
    const year = month <= 5 ? gy - 824 : gy - 825;
    const ms: MonthStart = { month, rasi: s.number, sankramamMs: s.startMs, firstDay, year };
    if (alt !== firstDay) ms.alternative = { rule: other, firstDay: alt };
    return ms;
  });
  cache.set(key, out);
  return out;
}

export interface MalayalamDate {
  year: number;
  month: number;
  monthEn: string;
  monthMl: string;
  day: number;
  /** True on day 1 */
  isMonthStart: boolean;
  /** Set when the other month rule would number this date differently */
  ruleDiffers: boolean;
}

export function malayalamDate(date: string, loc: ReferenceLocation, conv: Convention): MalayalamDate {
  const y = Number(date.slice(0, 4));
  const list = monthStarts(y - 1, y, loc, conv);
  let cur: MonthStart | undefined;
  for (const m of list) if (m.firstDay <= date) cur = m;
  if (!cur) throw new Error(`No Malayalam month found for ${date}`);
  const day = Math.round((Date.parse(date) - Date.parse(cur.firstDay)) / 86_400_000) + 1;
  const next = list.find((m) => m.firstDay > date);
  const ruleDiffers = Boolean(
    (cur.alternative && cur.alternative.firstDay > date) || (next?.alternative && next.alternative.firstDay <= date),
  );
  const names = MALAYALAM_MONTHS[cur.month - 1];
  return { year: cur.year, month: cur.month, monthEn: names.en, monthMl: names.ml, day, isMonthStart: day === 1, ruleDiffers };
}
