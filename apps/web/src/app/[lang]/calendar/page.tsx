import { ChevronLeft, ChevronRight, Sunrise, Sunset } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarMethod } from "@/components/calendar/CalendarMethod";
import { CalculatedChip, dayHref, ElementName, longDate, monthName, rowDate, until } from "@/components/calendar/parts";
import { PageIntro } from "@/components/Section";
import { calendarStrings, type CalendarStrings } from "@/i18n/calendar";
import type { Locale } from "@/i18n/config";
import { calendarMonth, isPlaceCode, PLACE_CODES, place, readMonth, shiftMonth, todayIst, type PlaceCode } from "@/lib/calendar";
import type { CalendarDay } from "@/lib/calendar-types";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = calendarStrings(locale);
  return pageMeta(locale, "/calendar", { title: t.title, description: t.lead });
}

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().slice(0, 40) || undefined;
}

/** The address of a month at a place; Thrissur, the default, is left out. */
function monthHref(locale: Locale, month: string, code: PlaceCode): string {
  const q = new URLSearchParams({ month });
  if (code !== "thrissur") q.set("place", code);
  return `/${locale}/calendar?${q}`;
}

function Today({ day, code, locale, t }: { day: CalendarDay; code: PlaceCode; locale: Locale; t: CalendarStrings }) {
  const p = place(code);
  const ml = day.malayalam;
  return (
    <section aria-labelledby="calendar-today" className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-card md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="calendar-today" className="kicker">{t.todayIn(locale === "ml" ? p.nameMl : p.nameEn)}</h2>
        <CalculatedChip t={t} />
      </div>
      <p className="mt-3 font-display text-[1.9rem] leading-tight md:text-[2.3rem]">{t.malayalamDate(locale === "ml" ? ml.monthMl : ml.monthEn, ml.day, ml.year)}</p>
      <p className="mt-1 text-ink-soft">{longDate(day.date, locale)}</p>
      <dl className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-[0.86rem] font-semibold text-ink-mute">{t.columns.star}</dt>
          <dd className="mt-0.5"><span className="font-semibold"><ElementName e={day.nakshatra} locale={locale} /></span> <span className="text-ink-soft">{until(day.nakshatra, day.date, locale, t)}</span></dd>
        </div>
        <div>
          <dt className="text-[0.86rem] font-semibold text-ink-mute">{t.columns.tithi}</dt>
          <dd className="mt-0.5"><span className="font-semibold"><ElementName e={day.tithi} locale={locale} /></span> <span className="text-ink-soft">{until(day.tithi, day.date, locale, t)}</span></dd>
        </div>
        <div>
          <dt className="text-[0.86rem] font-semibold text-ink-mute">{t.sunrise}</dt>
          <dd className="tabular mt-0.5 flex items-center gap-1.5"><Sunrise size={16} aria-hidden="true" className="text-accent" />{day.sunrise} {t.ist}</dd>
        </div>
        <div>
          <dt className="text-[0.86rem] font-semibold text-ink-mute">{t.sunset}</dt>
          <dd className="tabular mt-0.5 flex items-center gap-1.5"><Sunset size={16} aria-hidden="true" className="text-accent" />{day.sunset} {t.ist}</dd>
        </div>
      </dl>
      {ml.ruleDiffers && <p className="mt-4 text-[0.92rem] text-ink-soft"><strong>{t.rulesDiffer}:</strong> {t.rulesDifferShort}</p>}
      <p className="mt-5"><Link href={dayHref(locale, day.date, code)} className="link-quiet font-semibold">{t.dayDetails}</Link></p>
    </section>
  );
}

function MonthList({ days, today, code, locale, t }: { days: CalendarDay[]; today: string; code: PlaceCode; locale: Locale; t: CalendarStrings }) {
  const c = t.columns;
  return (
    <div className="mt-6">
      <div aria-hidden="true" className="hidden grid-cols-[8.5rem_10rem_minmax(0,1fr)_minmax(0,1fr)_7.5rem] gap-x-4 border-b border-line-strong pb-2 text-[0.84rem] font-semibold text-ink-mute md:grid">
        <span>{c.date}</span><span>{c.malayalam}</span><span>{c.star}</span><span>{c.tithi}</span><span>{c.sun}</span>
      </div>
      <ol className="border-b border-line">
        {days.map((d) => {
          const ml = d.malayalam;
          const isToday = d.date === today;
          const mlMonth = locale === "ml" ? ml.monthMl : ml.monthEn;
          return (
            <li key={d.date} id={`d-${d.date}`} className={`grid grid-cols-2 gap-x-4 gap-y-1 border-t border-line py-3 md:grid-cols-[8.5rem_10rem_minmax(0,1fr)_minmax(0,1fr)_7.5rem] md:items-baseline ${isToday ? "bg-accent-soft/40 -mx-3 px-3 rounded-[var(--radius-control)]" : ""} ${ml.day === 1 ? "border-t-line-strong" : ""}`}>
              <p>
                <Link href={dayHref(locale, d.date, code)} className="link-quiet font-semibold" aria-current={isToday ? "date" : undefined}>
                  {rowDate(d.date, locale)}
                </Link>
                {isToday && <span className="ml-2 text-[0.8rem] font-semibold uppercase tracking-[0.04em] text-brand">{t.today}</span>}
              </p>
              <p className={ml.day === 1 ? "font-semibold" : ""}>
                <span className="sr-only">{c.malayalam}: </span>
                {ml.day === 1 ? t.monthStarts(mlMonth) : `${mlMonth} ${ml.day}`}
                {ml.ruleDiffers && <span className="ml-1.5 inline-block rounded-full bg-st-disputed-bg px-2 text-[0.78rem] font-semibold text-st-disputed" title={t.rulesDifferShort}>{t.rulesDiffer}</span>}
              </p>
              <p><span className="sr-only">{c.star}: </span><span className="font-semibold"><ElementName e={d.nakshatra} locale={locale} /></span> <span className="text-[0.92rem] text-ink-soft">{until(d.nakshatra, d.date, locale, t)}</span></p>
              <p><span className="sr-only">{c.tithi}: </span><ElementName e={d.tithi} locale={locale} /> <span className="text-[0.92rem] text-ink-soft">{until(d.tithi, d.date, locale, t)}</span></p>
              <p className="tabular col-span-2 text-[0.88rem] text-ink-soft md:col-span-1 md:text-[0.92rem]"><span className="sr-only">{c.sun}: </span>{d.sunrise} · {d.sunset}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

async function Calendar({ searchParams, locale }: { searchParams: PageProps<"/[lang]/calendar">["searchParams"]; locale: Locale }) {
  const t = calendarStrings(locale);
  const [sp, today] = await Promise.all([searchParams, todayIst()]);
  const askedPlace = first(sp.place);
  const code: PlaceCode = isPlaceCode(askedPlace) ? askedPlace : "thrissur";
  const askedMonth = first(sp.month);
  const month = readMonth(askedMonth) ?? today.slice(0, 7);
  const data = await calendarMonth(month, code);
  const todayData = month === today.slice(0, 7) ? data.days.find((d) => d.date === today) : undefined;
  const prev = shiftMonth(month, -1), next = shiftMonth(month, 1);
  const mlMonths = [...new Map(data.days.map((d) => [`${d.malayalam.year}-${d.malayalam.month}`, locale === "ml" ? `${d.malayalam.year} ${d.malayalam.monthMl}` : `${d.malayalam.monthEn} ${d.malayalam.year}`])).values()];

  return (
    <>
      {askedMonth && !readMonth(askedMonth) && <p className="mb-4 text-ink-soft" role="status">{t.outOfRange}</p>}
      {todayData && <Today day={todayData} code={code} locale={locale} t={t} />}

      <section aria-labelledby="calendar-month" className={todayData ? "mt-12" : ""}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="calendar-month" className="h-section">{monthName(month, locale)}</h2>
            <p className="mt-1 text-ink-soft">{t.monthSpan(mlMonths.join(", "))}</p>
          </div>
          <CalculatedChip t={t} />
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <nav aria-label={t.controls} className="flex flex-wrap gap-2">
            {prev && <Link href={monthHref(locale, prev, code)} className="btn btn-secondary btn-sm"><ChevronLeft size={16} aria-hidden="true" />{t.previous}</Link>}
            {month !== today.slice(0, 7) && <Link href={monthHref(locale, today.slice(0, 7), code)} className="btn btn-secondary btn-sm">{t.thisMonth}</Link>}
            {next && <Link href={monthHref(locale, next, code)} className="btn btn-secondary btn-sm">{t.next}<ChevronRight size={16} aria-hidden="true" /></Link>}
          </nav>
          <form action={`/${locale}/calendar`} method="get" className="flex flex-wrap items-end gap-2 sm:ml-auto">
            <input type="hidden" name="month" value={month} />
            <div>
              <label htmlFor="calendar-place" className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{t.place}</label>
              <select id="calendar-place" name="place" defaultValue={code} className="field" aria-describedby="calendar-place-hint">
                {PLACE_CODES.map((c) => {
                  const p = place(c);
                  return <option key={c} value={c}>{locale === "ml" ? p.nameMl : p.nameEn}</option>;
                })}
              </select>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">{t.showPlace}</button>
          </form>
        </div>
        <p id="calendar-place-hint" className="mt-2 text-[0.86rem] text-ink-mute">{t.placeHint}</p>

        <MonthList days={data.days} today={today} code={code} locale={locale} t={t} />
        <p className="measure mt-4 text-[0.92rem] text-ink-soft">{t.calculatedLong}</p>
      </section>

      <section aria-labelledby="pirannal-link" className="mt-12 rounded-[var(--radius-panel)] border border-line bg-sunken/50 p-5 md:p-6">
        <h2 id="pirannal-link" className="h-sub"><Link href={`/${locale}/calendar/pirannal`} className="link-quiet">{t.pirannalLink}</Link></h2>
        <p className="mt-1.5 text-ink-soft">{t.pirannalLinkHint}</p>
      </section>

      <CalendarMethod t={t} code={code} locale={locale} />
    </>
  );
}

export default async function CalendarPage({ searchParams }: PageProps<"/[lang]/calendar">) {
  const locale = await getLocale();
  const t = calendarStrings(locale);
  return (
    <>
      <PageIntro title={t.title} lead={t.lead} sub={{ text: locale === "ml" ? "Malayalam Calendar" : "മലയാളം കലണ്ടർ", lang: locale === "ml" ? "en" : "ml" }} />
      <div className="container-page py-10 md:py-12">
        <Suspense fallback={<p className="text-ink-mute" role="status">{t.loading}</p>}>
          <Calendar searchParams={searchParams} locale={locale} />
        </Suspense>
      </div>
    </>
  );
}
