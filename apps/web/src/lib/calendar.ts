import { cacheLife } from "next/cache";
import {
  addDays,
  DEFAULT_LOCATION,
  istClock,
  istDateOf,
  KS_DRIK_LAHIRI_V1,
  LOCATIONS,
  MALAYALAM_MONTHS,
  monthStarts,
  NAKSHATRAS,
  panchangDay,
  spans,
  sunrise,
  type DayElement,
  type PanchangDay,
} from "@panchangam";
import type { CalendarDay, CalendarElement, CalendarMonth, CalendarPlace, PirannalAnswer, PirannalMonth } from "./calendar-types";

/**
 * The Malayalam calendar as this site calculates it, with the one engine in packages/panchangam
 * (convention KS-Drik-Lahiri-v1). Nothing here is checked against a printed Panchangam: every
 * value is shown as calculated, to be confirmed with the temple.
 */

/** The years the calendar answers for. Outside them the engine has not been checked at all. */
export const FIRST_YEAR = 1900;
export const LAST_YEAR = 2100;

export const PLACE_CODES = ["thrissur", "thiruvananthapuram", "kasaragod"] as const;
export type PlaceCode = (typeof PLACE_CODES)[number];

export function isPlaceCode(v: unknown): v is PlaceCode {
  return typeof v === "string" && (PLACE_CODES as readonly string[]).includes(v);
}

export function place(code: PlaceCode = "thrissur"): CalendarPlace {
  const l = LOCATIONS[code] ?? DEFAULT_LOCATION;
  return { code: l.code as PlaceCode, nameEn: l.nameEn, nameMl: l.nameMl, latitude: l.latitude, longitude: l.longitude };
}

/** "YYYY-MM" within the calendar's years, or null. */
export function readMonth(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return null;
  const y = Number(v.slice(0, 4));
  return y >= FIRST_YEAR && y <= LAST_YEAR ? v : null;
}

/** "YYYY-MM-DD", a real date within the calendar's years, or null. */
export function readDate(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  const y = d.getUTCFullYear();
  return y >= FIRST_YEAR && y <= LAST_YEAR ? v : null;
}

export function shiftMonth(month: string, by: number): string | null {
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7)) - 1 + by;
  const d = new Date(Date.UTC(y, m, 1));
  return readMonth(d.toISOString().slice(0, 7));
}

function element(e: DayElement): CalendarElement {
  return { number: e.number, nameEn: e.nameEn, nameMl: e.nameMl ?? null, endIst: e.endIst, endDate: e.endDate, endNazhika: e.endNazhika };
}

function toDay(p: PanchangDay): CalendarDay {
  return {
    date: p.date,
    weekday: p.weekday,
    malayalam: { year: p.malayalam.year, month: p.malayalam.month, monthEn: p.malayalam.monthEn, monthMl: p.malayalam.monthMl, day: p.malayalam.day, ruleDiffers: p.malayalam.ruleDiffers },
    sunrise: p.sunriseIst,
    sunset: p.sunsetIst,
    tithi: element(p.tithi),
    nakshatra: element(p.nakshatra),
    yoga: element(p.yoga),
    karana: element(p.karana),
    all: {
      tithi: p.all.tithi.map(element),
      nakshatra: p.all.nakshatra.map(element),
      yoga: p.all.yoga.map(element),
      karana: p.all.karana.map(element),
    },
    skipped: p.skipped.map((s) => ({ kind: s.kind as "tithi" | "nakshatra" | "yoga", ...element(s) })),
  };
}

/** One day, sunrise to the next sunrise. The same inputs always give the same answer. */
export async function calendarDay(date: string, code: PlaceCode): Promise<CalendarDay> {
  "use cache";
  cacheLife("max");
  return toDay(panchangDay(date, LOCATIONS[code], KS_DRIK_LAHIRI_V1));
}

/** Every day of a civil month. */
export async function calendarMonth(month: string, code: PlaceCode): Promise<CalendarMonth> {
  "use cache";
  cacheLife("max");
  const days: CalendarDay[] = [];
  for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) days.push(toDay(panchangDay(d, LOCATIONS[code], KS_DRIK_LAHIRI_V1)));
  return { month, place: place(code), days };
}

/** Today's civil date in India. Cached briefly, so pages stay fast and still turn over at midnight. */
export async function todayIst(): Promise<string> {
  "use cache";
  cacheLife("minutes");
  return istDateOf(Date.now());
}

// ---------------------------------------------------------------------------------------------
// Pirannal (the birthday by birth star): the days in the birth month whose sunrise falls in the
// birth star. The finder never chooses between two such days: rules differ, so both are shown.
// ---------------------------------------------------------------------------------------------

/** The Malayalam month (1-12) and year of the Panchangam day that contains an instant. */
function malayalamOfInstant(ms: number, code: PlaceCode): { year: number; month: number; date: string } {
  let date = istDateOf(ms);
  if (ms < sunrise(date, LOCATIONS[code], KS_DRIK_LAHIRI_V1)) date = addDays(date, -1);
  const p = panchangDay(date, LOCATIONS[code], KS_DRIK_LAHIRI_V1);
  return { year: p.malayalam.year, month: p.malayalam.month, date };
}

/** The star (1-27) running at an instant. */
function starAt(ms: number): { star: number; endMs: number } {
  const list = spans("nakshatra", ms - 3_600_000, ms + 3_600_000, KS_DRIK_LAHIRI_V1);
  const s = list.find((x) => x.startMs <= ms && ms < x.endMs);
  if (!s) throw new Error("No star found");
  return { star: s.number, endMs: s.endMs };
}

/** Stars that run during a civil date, with their times, for a birth date given without a time. */
function starsOnDate(date: string): { star: number; fromIst: string | null; toIst: string | null }[] {
  const start = Date.parse(`${date}T00:00:00+05:30`);
  const end = start + 86_400_000;
  return spans("nakshatra", start, end, KS_DRIK_LAHIRI_V1)
    .filter((s) => s.endMs > start && s.startMs < end)
    .map((s) => ({ star: s.number, fromIst: s.startMs > start ? istClock(s.startMs) : null, toIst: s.endMs < end ? istClock(s.endMs) : null }));
}

function monthBounds(year: number, month: number, code: PlaceCode): { first: string; last: string } | null {
  const gy = month <= 5 ? year + 824 : year + 825;
  const list = monthStarts(gy - 1, gy + 1, LOCATIONS[code], KS_DRIK_LAHIRI_V1);
  const i = list.findIndex((m) => m.year === year && m.month === month);
  if (i < 0 || i + 1 >= list.length) return null;
  return { first: list[i].firstDay, last: addDays(list[i + 1].firstDay, -1) };
}

function pirannalIn(year: number, month: number, star: number, code: PlaceCode): PirannalMonth | null {
  const b = monthBounds(year, month, code);
  if (!b) return null;
  const loc = LOCATIONS[code];
  const from = sunrise(b.first, loc, KS_DRIK_LAHIRI_V1);
  const to = sunrise(addDays(b.last, 1), loc, KS_DRIK_LAHIRI_V1);
  const runs = spans("nakshatra", from, to, KS_DRIK_LAHIRI_V1).filter((s) => s.number === star && s.endMs > from && s.startMs < to);
  const atSunrise: string[] = [];
  for (let d = b.first; d <= b.last; d = addDays(d, 1)) {
    const r = sunrise(d, loc, KS_DRIK_LAHIRI_V1);
    if (runs.some((s) => s.startMs <= r && r < s.endMs)) atSunrise.push(d);
  }
  const names = MALAYALAM_MONTHS[month - 1];
  return {
    year,
    month,
    monthEn: names.en,
    monthMl: names.ml,
    first: b.first,
    last: b.last,
    atSunrise,
    runs: runs.map((s) => ({ fromDate: istDateOf(s.startMs), fromIst: istClock(s.startMs), toDate: istDateOf(s.endMs), toIst: istClock(s.endMs) })),
  };
}

/** The birth month's next two occurrences from today, with the days the birth star holds at sunrise. */
function upcoming(month: number, star: number, code: PlaceCode, today: string): PirannalMonth[] {
  const now = malayalamOfInstant(Date.parse(`${today}T12:00:00+05:30`), code);
  const out: PirannalMonth[] = [];
  for (let year = now.year - 1; year <= now.year + 2 && out.length < 2; year++) {
    const m = pirannalIn(year, month, star, code);
    if (m && m.last >= today) out.push(m);
  }
  return out;
}

export interface PirannalQuestion {
  /** Either the star and month the reader knows, or a birth date (and, if known, the time in IST). */
  star?: number;
  month?: number;
  birthDate?: string;
  birthTime?: string;
  place: PlaceCode;
}

export function answerPirannal(q: PirannalQuestion, today: string): PirannalAnswer {
  if (q.birthDate) {
    if (q.birthTime) {
      const ms = Date.parse(`${q.birthDate}T${q.birthTime}:00+05:30`);
      const { star } = starAt(ms);
      const ml = malayalamOfInstant(ms, q.place);
      return { kind: "found", from: "birth", star, starEn: NAKSHATRAS[star - 1].en, starMl: NAKSHATRAS[star - 1].ml, month: ml.month, monthEn: MALAYALAM_MONTHS[ml.month - 1].en, monthMl: MALAYALAM_MONTHS[ml.month - 1].ml, months: upcoming(ml.month, star, q.place, today) };
    }
    const stars = starsOnDate(q.birthDate);
    // A birth before sunrise belongs to the previous Panchangam day, so without a time the month
    // is certain only when the whole date falls in one month.
    const early = malayalamOfInstant(Date.parse(`${q.birthDate}T00:00:00+05:30`), q.place);
    const late = malayalamOfInstant(Date.parse(`${q.birthDate}T23:59:00+05:30`), q.place);
    if (stars.length === 1 && early.month === late.month) {
      const star = stars[0].star;
      return { kind: "found", from: "birth", star, starEn: NAKSHATRAS[star - 1].en, starMl: NAKSHATRAS[star - 1].ml, month: late.month, monthEn: MALAYALAM_MONTHS[late.month - 1].en, monthMl: MALAYALAM_MONTHS[late.month - 1].ml, months: upcoming(late.month, star, q.place, today) };
    }
    return {
      kind: "need_time",
      stars: stars.map((s) => ({ star: s.star, starEn: NAKSHATRAS[s.star - 1].en, starMl: NAKSHATRAS[s.star - 1].ml, fromIst: s.fromIst, toIst: s.toIst })),
      monthChanges: early.month !== late.month,
    };
  }
  const star = q.star!, month = q.month!;
  return { kind: "found", from: "chosen", star, starEn: NAKSHATRAS[star - 1].en, starMl: NAKSHATRAS[star - 1].ml, month, monthEn: MALAYALAM_MONTHS[month - 1].en, monthMl: MALAYALAM_MONTHS[month - 1].ml, months: upcoming(month, star, q.place, today) };
}

export const CONVENTION = {
  code: KS_DRIK_LAHIRI_V1.code,
  library: `${KS_DRIK_LAHIRI_V1.library.name} ${KS_DRIK_LAHIRI_V1.library.version}`,
};
