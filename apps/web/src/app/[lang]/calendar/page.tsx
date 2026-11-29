import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarGrid } from "@/components/calendar/CalendarGrid";
import { CalendarMethod } from "@/components/calendar/CalendarMethod";
import { CalculatedChip, dayHref, monthName } from "@/components/calendar/parts";
import { PageIntro } from "@/components/Section";
import { calendarStrings } from "@/i18n/calendar";
import type { Locale } from "@/i18n/config";
import { calendarMonth, isPlaceCode, PLACE_CODES, place, readMonth, shiftMonth, todayIst, type PlaceCode } from "@/lib/calendar";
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

async function Calendar({ searchParams, locale }: { searchParams: PageProps<"/[lang]/calendar">["searchParams"]; locale: Locale }) {
  const t = calendarStrings(locale);
  const [sp, today] = await Promise.all([searchParams, todayIst()]);
  const askedPlace = first(sp.place);
  const code: PlaceCode = isPlaceCode(askedPlace) ? askedPlace : "thrissur";
  const askedMonth = first(sp.month);
  const month = readMonth(askedMonth) ?? today.slice(0, 7);
  const data = await calendarMonth(month, code);
  const prev = shiftMonth(month, -1), next = shiftMonth(month, 1);
  const mlMonths = [...new Map(data.days.map((d) => [`${d.malayalam.year}-${d.malayalam.month}`, locale === "ml" ? `${d.malayalam.year} ${d.malayalam.monthMl}` : `${d.malayalam.monthEn} ${d.malayalam.year}`])).values()];

  return (
    <>
      {askedMonth && !readMonth(askedMonth) && <p className="mb-4 text-ink-soft" role="status">{t.outOfRange}</p>}

      <section aria-labelledby="calendar-month">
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

        <CalendarGrid days={data.days} today={today} locale={locale} place={locale === "ml" ? data.place.nameMl : data.place.nameEn} dayHref={Object.fromEntries(data.days.map((d) => [d.date, dayHref(locale, d.date, code)]))} />
        <p className="measure mt-4 text-[0.92rem] text-ink-soft">{t.calculatedLong}</p>
      </section>

      <section aria-labelledby="calendar-words" className="mt-12">
        <h2 id="calendar-words" className="h-sub">{t.glossaryTitle}</h2>
        <dl className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {t.glossary.map(([term, body]) => (
            <div key={term} className="border-t border-line pt-3">
              <dt className="font-semibold">{term}</dt>
              <dd className="mt-1 text-[0.96rem] text-ink-soft">{body}</dd>
            </div>
          ))}
        </dl>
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
