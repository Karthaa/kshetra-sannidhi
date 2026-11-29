import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarMethod } from "@/components/calendar/CalendarMethod";
import { CalculatedChip, dayHref, ElementName, longDate, shortDate } from "@/components/calendar/parts";
import { PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { calendarStrings, type CalendarStrings } from "@/i18n/calendar";
import type { Locale } from "@/i18n/config";
import { calendarDay, isPlaceCode, place, readDate, type PlaceCode } from "@/lib/calendar";
import type { CalendarDay, CalendarElement } from "@/lib/calendar-types";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

/** Cache Components needs one value to build the page shell; every other day is calculated on request. */
export function generateStaticParams() {
  return [{ date: "2026-11-01" }];
}

/** Day pages are endless, so search engines are asked not to index them; the month page is the one to find. */
export async function generateMetadata({ params }: PageProps<"/[lang]/calendar/[date]">): Promise<Metadata> {
  const [{ date }, locale] = await Promise.all([params, getLocale()]);
  const t = calendarStrings(locale);
  const d = readDate(date);
  const meta = pageMeta(locale, `/calendar/${date}`, { title: d ? `${longDate(d, locale)} · ${t.title}` : t.title, description: t.lead });
  return { ...meta, robots: { index: false, follow: true } };
}

const shift = (date: string, by: number) => new Date(Date.parse(`${date}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().slice(0, 40) || undefined;
}

function Ends({ e, day, locale }: { e: CalendarElement; day: string; locale: Locale }) {
  return (
    <span className="tabular">
      {e.endIst}
      {e.endDate !== day && <span className="text-ink-mute">, {shortDate(e.endDate, locale)}</span>}
    </span>
  );
}

function Kind({ kind, day, locale, t }: { kind: "tithi" | "nakshatra" | "yoga" | "karana"; day: CalendarDay; locale: Locale; t: CalendarStrings }) {
  const list = day.all[kind];
  const id = `kind-${kind}`;
  return (
    <section aria-labelledby={id} className="border-t border-line py-5">
      <h3 id={id} className="text-[1.15rem] font-semibold">{t.kinds[kind]}</h3>
      {kind === "tithi" && <p className="mt-0.5 text-[0.92rem] text-ink-mute">{day.tithi.number <= 15 ? t.paksha.shukla : t.paksha.krishna}</p>}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[22rem] text-left text-[0.96rem]">
          <thead>
            <tr className="text-[0.84rem] text-ink-mute">
              <th scope="col" className="py-1 pr-4 font-semibold">{t.kinds[kind]}</th>
              <th scope="col" className="py-1 pr-4 font-semibold">{t.endsAt} ({t.ist})</th>
              <th scope="col" className="py-1 font-semibold"><abbr title={t.nazhikaHint} className="no-underline">{t.nazhika}</abbr></th>
            </tr>
          </thead>
          <tbody>
            {list.map((e, i) => (
              <tr key={`${e.number}-${e.endIst}`} className="border-t border-line">
                <td className="py-1.5 pr-4">
                  <span className={i === 0 ? "font-semibold" : ""}><ElementName e={e} locale={locale} /></span>
                  <span className="ml-2 text-[0.8rem] text-ink-mute">{i === 0 ? t.atSunrise : t.thenLabel}</span>
                </td>
                <td className="py-1.5 pr-4"><Ends e={e} day={day.date} locale={locale} /></td>
                <td className="tabular py-1.5">{e.endNazhika}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

async function Day({ params, searchParams, locale }: { params: PageProps<"/[lang]/calendar/[date]">["params"]; searchParams: PageProps<"/[lang]/calendar/[date]">["searchParams"]; locale: Locale }) {
  const t = calendarStrings(locale);
  const [{ date: asked }, sp] = await Promise.all([params, searchParams]);
  const date = readDate(asked);
  if (!date) notFound();
  const askedPlace = first(sp.place);
  const code: PlaceCode = isPlaceCode(askedPlace) ? askedPlace : "thrissur";
  const day = await calendarDay(date, code);
  const p = place(code);
  const ml = day.malayalam;
  const prev = readDate(shift(date, -1)), next = readDate(shift(date, 1));
  const month = `/${locale}/calendar?month=${date.slice(0, 7)}${code === "thrissur" ? "" : `&place=${code}`}#d-${date}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-[1.7rem] leading-tight md:text-[2rem]">{t.malayalamDate(locale === "ml" ? ml.monthMl : ml.monthEn, ml.day, ml.year)}</p>
        <CalculatedChip t={t} />
      </div>
      <p className="mt-1 text-ink-soft">{t.kollavarsham} {ml.year} · {locale === "ml" ? p.nameMl : p.nameEn}</p>
      {ml.ruleDiffers && (
        <div className="mt-4 rounded-[var(--radius-control)] bg-st-disputed-bg px-4 py-3 text-[0.96rem]">
          <p className="font-semibold text-st-disputed">{t.rulesDiffer}</p>
          <p className="mt-0.5 text-ink">{t.rulesDifferBody}</p>
        </div>
      )}

      <dl className="mt-6 grid max-w-xl grid-cols-2 gap-4">
        <div><dt className="text-[0.86rem] font-semibold text-ink-mute">{t.sunrise}</dt><dd className="tabular text-[1.2rem]">{day.sunrise} {t.ist}</dd></div>
        <div><dt className="text-[0.86rem] font-semibold text-ink-mute">{t.sunset}</dt><dd className="tabular text-[1.2rem]">{day.sunset} {t.ist}</dd></div>
      </dl>

      <section aria-labelledby="day-elements" className="mt-8 max-w-3xl">
        <h2 id="day-elements" className="h-sub">{t.dayDetails}</h2>
        <p className="mt-2 text-ink-soft">{t.sunriseToSunrise}</p>
        <div className="mt-4 border-b border-line">
          {(["nakshatra", "tithi", "yoga", "karana"] as const).map((k) => <Kind key={k} kind={k} day={day} locale={locale} t={t} />)}
        </div>
        {day.skipped.length > 0 && (
          <div className="mt-6">
            <h3 className="text-[1.05rem] font-semibold">{t.skippedTitle}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
              {day.skipped.map((s) => (
                <li key={`${s.kind}-${s.number}`}>{t.skipped(t.kinds[s.kind], locale === "ml" && s.nameMl ? s.nameMl : s.nameEn)}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-6 text-[0.92rem] text-ink-soft">{t.calculatedLong}</p>
      </section>

      <nav aria-label={t.controls} className="mt-8 flex flex-wrap gap-2">
        {prev && <Link href={dayHref(locale, prev, code)} className="btn btn-secondary btn-sm"><ChevronLeft size={16} aria-hidden="true" />{t.previousDay}</Link>}
        <Link href={month} className="btn btn-secondary btn-sm">{t.backToMonth}</Link>
        {next && <Link href={dayHref(locale, next, code)} className="btn btn-secondary btn-sm">{t.nextDay}<ChevronRight size={16} aria-hidden="true" /></Link>}
      </nav>

      <CalendarMethod t={t} code={code} locale={locale} />
    </>
  );
}

async function DayPage({ params, searchParams, locale }: { params: PageProps<"/[lang]/calendar/[date]">["params"]; searchParams: PageProps<"/[lang]/calendar/[date]">["searchParams"]; locale: Locale }) {
  const t = calendarStrings(locale);
  const dict = getDictionary(locale);
  const { date } = await params;
  const d = readDate(date);
  if (!d) notFound();
  return (
    <>
      <PageIntro
        title={longDate(d, locale)}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/calendar`, label: t.title }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-10 md:py-12">
        <Day params={params} searchParams={searchParams} locale={locale} />
      </div>
    </>
  );
}

/** The date comes from the address, so the whole page waits for it inside one boundary. */
export default async function CalendarDayPage({ params, searchParams }: PageProps<"/[lang]/calendar/[date]">) {
  const locale = await getLocale();
  const t = calendarStrings(locale);
  return (
    <Suspense fallback={<div className="container-page py-10"><p className="text-ink-mute" role="status">{t.loading}</p></div>}>
      <DayPage params={params} searchParams={searchParams} locale={locale} />
    </Suspense>
  );
}
