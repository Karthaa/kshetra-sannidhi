import { Calculator } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { CalendarStrings } from "@/i18n/calendar.en";
import type { CalendarElement } from "@/lib/calendar-types";

/** The address of one day; Thrissur, the default place, is left out. */
export function dayHref(locale: Locale, date: string, code: string): string {
  return `/${locale}/calendar/${date}${code === "thrissur" ? "" : `?place=${code}`}`;
}

const tag = (locale: Locale) => (locale === "ml" ? "ml-IN" : "en-IN");

/** A civil date ("YYYY-MM-DD") in words. */
export function longDate(date: string, locale: Locale, weekday = true): string {
  return new Intl.DateTimeFormat(tag(locale), { ...(weekday ? { weekday: "long" } : {}), day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** "Sat, 21 Nov": short enough for a row of the month. */
export function rowDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

export function shortDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

export function monthName(month: string, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
}

/** An element's name in the page's language; names without a Malayalam form stay in English. */
export function ElementName({ e, locale }: { e: CalendarElement; locale: Locale }) {
  if (locale === "ml" && e.nameMl) return <span lang="ml">{e.nameMl}</span>;
  return <span lang="en">{e.nameEn}</span>;
}

/** "until 06:32", with the day when the element runs past the day it was named on. */
export function until(e: CalendarElement, day: string, locale: Locale, t: CalendarStrings): string {
  if (e.endDate === day) return t.until(e.endIst);
  const next = new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  if (e.endDate === next) return t.untilNext(e.endIst);
  return t.untilOn(e.endIst, shortDate(e.endDate, locale));
}

/** The label every group of calculated values carries. */
export function CalculatedChip({ t }: { t: CalendarStrings }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-[0.8rem] font-semibold text-ink-soft">
      <Calculator size={14} aria-hidden="true" className="text-accent" />
      {t.calculated}
    </span>
  );
}
