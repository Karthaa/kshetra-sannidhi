"use client";

import { Calculator, Sunrise, Sunset } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { calendarStrings } from "@/i18n/calendar";
import type { Locale } from "@/i18n/config";
import type { CalendarDay, CalendarElement } from "@/lib/calendar-types";

const tag = (locale: Locale) => (locale === "ml" ? "ml-IN" : "en-IN");
const longDate = (date: string, locale: Locale) =>
  new Intl.DateTimeFormat(tag(locale), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const shortDate = (date: string, locale: Locale) => new Intl.DateTimeFormat(tag(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

function name(e: CalendarElement, locale: Locale) {
  return locale === "ml" && e.nameMl ? e.nameMl : e.nameEn;
}

/**
 * The month as a calendar: seven columns, Sunday first. Each date shows its Malayalam date and the
 * star at sunrise; choosing one explains that day in plain words beside the month.
 */
export function CalendarGrid({ days, today, locale, place, dayHref }: { days: CalendarDay[]; today: string; locale: Locale; place: string; dayHref: Record<string, string> }) {
  const t = calendarStrings(locale);
  const initial = days.find((d) => d.date === today)?.date ?? days[0].date;
  const [picked, setPicked] = useState(initial);
  const day = days.find((d) => d.date === picked) ?? days[0];
  const lead = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();

  const until = (e: CalendarElement, on: string) => {
    if (e.endDate === on) return t.until(e.endIst);
    const next = new Date(Date.parse(`${on}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    return e.endDate === next ? t.untilNext(e.endIst) : t.untilOn(e.endIst, shortDate(e.endDate, locale));
  };

  // Arrow keys move between dates, as in any calendar.
  function onKey(e: React.KeyboardEvent, index: number) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step === undefined) return;
    const next = days[index + step];
    if (!next) return;
    e.preventDefault();
    setPicked(next.date);
    document.getElementById(`cal-${next.date}`)?.focus();
  }

  const ml = day.malayalam;
  const mlMonth = locale === "ml" ? ml.monthMl : ml.monthEn;
  const half = day.tithi.number <= 15 ? t.half.shukla : t.half.krishna;

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div role="grid" aria-label={t.grid} aria-describedby="calendar-grid-hint" className="rounded-[var(--radius-panel)] border border-line bg-surface p-2 shadow-card sm:p-3">
          <div role="row" className="grid grid-cols-7 gap-1 pb-1.5">
            {t.weekdaysShort.map((w) => (
              <span key={w} role="columnheader" className={`py-1 text-center text-[0.78rem] font-semibold uppercase tracking-[0.04em] sm:text-[0.82rem] text-ink-mute`}>{w}</span>
            ))}
          </div>
          {Array.from({ length: Math.ceil((lead + days.length) / 7) }, (_, week) => (
            <div role="row" key={week} className="grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }, (_, col) => {
                const i = week * 7 + col - lead;
                const d = days[i];
                if (!d) return <span key={col} role="gridcell" aria-hidden="true" />;
                const on = d.date === picked;
                const isToday = d.date === today;
                const start = d.malayalam.day === 1;
                const dm = locale === "ml" ? d.malayalam.monthMl : d.malayalam.monthEn;
                return (
                  <span key={col} role="gridcell" aria-selected={on}>
                    <button
                      type="button"
                      id={`cal-${d.date}`}
                      tabIndex={on ? 0 : -1}
                      onClick={() => setPicked(d.date)}
                      onKeyDown={(e) => onKey(e, i)}
                      aria-current={isToday ? "date" : undefined}
                      className={`relative flex h-full min-h-[4.1rem] w-full flex-col items-start rounded-[var(--radius-control)] border px-1.5 py-1.5 text-left transition-colors duration-[var(--duration-fast)] sm:min-h-[5.6rem] sm:px-2 ${
                        on ? "border-brand bg-brand text-inverse" : isToday ? "border-accent bg-accent-soft/50 hover:bg-accent-soft" : "border-transparent hover:border-line-strong hover:bg-sunken/60"
                      }`}
                    >
                      <span className="sr-only">{`${longDate(d.date, locale)}, ${t.malayalamDate(dm, d.malayalam.day, d.malayalam.year)}, ${name(d.nakshatra, locale)}${isToday ? `, ${t.today}` : ""}`}</span>
                      <span aria-hidden="true" className="tabular text-[1.05rem] font-semibold leading-none sm:text-[1.25rem]">{Number(d.date.slice(8))}</span>
                      <span aria-hidden="true" className={`mt-1 text-[0.72rem] leading-tight sm:text-[0.8rem] ${on ? "text-inverse" : start ? "font-semibold text-brand" : "text-ink-soft"}`}>
                        {start ? <><span className="sm:hidden">{d.malayalam.day}</span><span className="hidden sm:inline">{dm} 1</span></> : d.malayalam.day}
                      </span>
                      <span aria-hidden="true" className={`mt-auto hidden w-full truncate text-[0.76rem] sm:block ${on ? "text-inverse" : "text-ink-mute"}`}>{name(d.nakshatra, locale)}</span>
                      {d.malayalam.ruleDiffers && <span aria-hidden="true" className={`absolute right-1.5 top-1.5 size-1.5 rounded-full ${on ? "bg-inverse" : "bg-st-disputed"}`} />}
                    </button>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <p id="calendar-grid-hint" className="mt-2 text-[0.86rem] text-ink-mute">{t.pickDay}</p>
      </div>

      <section aria-labelledby="calendar-explained" aria-live="polite" className="min-w-0 rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-card md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="calendar-explained" className="kicker">{picked === today ? t.todayIn(place) : t.explainTitle}</h3>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-[0.78rem] font-semibold text-ink-soft">
            <Calculator size={13} aria-hidden="true" className="text-accent" />
            {t.calculated}
          </span>
        </div>
        <p className="mt-3 font-display text-[1.7rem] leading-tight">{t.malayalamDate(mlMonth, ml.day, ml.year)}</p>
        <p className="mt-0.5 text-ink-soft">{longDate(day.date, locale)}</p>

        <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3">
          <div><dt className="text-[0.82rem] font-semibold text-ink-mute">{t.columns.star}</dt><dd className="font-semibold">{name(day.nakshatra, locale)}</dd></div>
          <div><dt className="text-[0.82rem] font-semibold text-ink-mute">{t.columns.tithi}</dt><dd className="font-semibold">{name(day.tithi, locale)}</dd></div>
          <div><dt className="text-[0.82rem] font-semibold text-ink-mute">{t.sunrise}</dt><dd className="tabular flex items-center gap-1.5"><Sunrise size={15} aria-hidden="true" className="text-accent" />{day.sunrise}</dd></div>
          <div><dt className="text-[0.82rem] font-semibold text-ink-mute">{t.sunset}</dt><dd className="tabular flex items-center gap-1.5"><Sunset size={15} aria-hidden="true" className="text-accent" />{day.sunset}</dd></div>
        </dl>

        <div className="mt-4 space-y-2.5 text-[0.96rem] text-ink-soft">
          <p>{ml.day === 1 ? t.explainMonthStart(mlMonth) : t.explainMalayalam(ml.day, mlMonth, ml.year)}</p>
          <p>{t.explainStar(name(day.nakshatra, locale), until(day.nakshatra, day.date))}</p>
          <p>{t.explainTithi(name(day.tithi, locale), half, until(day.tithi, day.date))}</p>
          <p>{t.explainSun(day.sunrise, day.sunset)}</p>
          {day.skipped.length > 0 && <p>{t.explainSkipped(day.skipped.map((s) => (locale === "ml" && s.nameMl ? s.nameMl : s.nameEn)).join(", "))}</p>}
        </div>
        {ml.ruleDiffers && (
          <div className="mt-4 rounded-[var(--radius-control)] bg-st-disputed-bg px-3.5 py-2.5 text-[0.92rem]">
            <p className="font-semibold text-st-disputed">{t.rulesDiffer}</p>
            <p className="mt-0.5 text-ink">{t.rulesDifferBody}</p>
          </div>
        )}
        <p className="mt-5"><Link href={dayHref[day.date]} className="btn btn-secondary btn-sm">{t.dayDetails}</Link></p>
      </section>
    </div>
  );
}
