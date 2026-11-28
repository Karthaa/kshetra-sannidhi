import { CalendarCheck, Repeat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MonthStrip } from "@/components/MonthStrip";
import { EmptyState, PageIntro } from "@/components/Section";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { approximateMalayalamMonth, getFestivals } from "@/lib/data";
import { ML_MONTHS, localText, malayalamMonthOf, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import type { FestivalListing } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.festivals.title, description: dict.festivals.lead, alternates: languageAlternates("/festivals") };
}

function FestivalList({ items, locale, dict }: { items: FestivalListing[]; locale: Locale; dict: Dictionary }) {
  return (
    <ul className="grid gap-x-14 md:grid-cols-2">
      {items.map((f) => {
        const where = siteName(f.site, locale);
        return (
          <li key={f.id} className="border-t border-line py-4">
            <h3 className="text-[1.14rem] leading-snug">{localText(f.name_en, f.name_local, locale)}</h3>
            {f.timing_text && (
              <p className="mt-1 flex items-start gap-1.5 text-[0.95rem] text-ink-soft">
                <Repeat size={14} aria-hidden="true" className="mt-[0.32rem] shrink-0 text-accent" />
                <span lang="en">{f.timing_text}</span>
              </p>
            )}
            <p className="mt-1.5 text-[0.92rem]">
              <span className="text-ink-mute">{dict.festivals.at} </span>
              <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
              <span className="text-ink-mute">, {localText(f.site.district_name_en, f.site.district_name_local, locale)}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export default async function FestivalsPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.festivals;
  const [festivals, current] = await Promise.all([getFestivals(), approximateMalayalamMonth()]);
  const byMonth = new Map<string, FestivalListing[]>();
  const rest: FestivalListing[] = [];
  for (const f of festivals) {
    const key = malayalamMonthOf(f.timing_text);
    if (key) byMonth.set(key, [...(byMonth.get(key) ?? []), f]);
    else rest.push(f);
  }
  const months = ML_MONTHS.filter((m) => byMonth.has(m.key));
  const counts = new Map([...byMonth.entries()].map(([k, v]) => [k, v.length]));

  return (
    <>
      <PageIntro title={dict.festivals.title} lead={dict.festivals.lead} />
      <div className="container-page py-10 md:py-12">
        {festivals.length === 0 && <EmptyState title={dict.festivals.none} />}

        {festivals.length > 0 && (
          <section aria-labelledby="timing" className="grid gap-x-14 gap-y-4 lg:grid-cols-[0.6fr_1.4fr]">
            <h2 id="timing" className="h-sub">{u.statusTitle}</h2>
            <dl className="border-b border-line">
              <div className="grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[13rem_1fr]">
                <dt className="flex items-center gap-2 font-semibold"><Repeat size={16} aria-hidden="true" className="text-accent" />{u.recurring}</dt>
                <dd className="text-[0.96rem] text-ink-soft">{u.recurringBody}</dd>
              </div>
              <div className="grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[13rem_1fr]">
                <dt className="flex items-center gap-2 font-semibold text-ink-mute"><CalendarCheck size={16} aria-hidden="true" />{u.confirmed}</dt>
                <dd className="text-[0.96rem] text-ink-soft">{u.confirmedBody}</dd>
              </div>
            </dl>
          </section>
        )}

        {months.length > 0 && (
          <section aria-labelledby="by-month" className="mt-14">
            <h2 id="by-month" className="h-section">{dict.festivals.byMonth}</h2>
            <p className="measure mt-2.5 text-ink-soft">{dict.festivals.monthNote}</p>
            <div className="mt-6">
              <MonthStrip counts={counts} current={current} locale={locale} dict={dict} hrefBase="" />
              <p className="mt-3 text-[0.86rem] text-ink-mute">{dict.ui.home.monthNote}</p>
            </div>
            {months.map((m) => (
              <div key={m.key} id={m.key} className="mt-12 scroll-mt-24">
                <h3 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[1.45rem]">
                  <span>{locale === "ml" ? m.ml : m.en}</span>
                  <span className="text-[1.05rem] text-ink-mute" lang={locale === "ml" ? "en" : "ml"}>{locale === "ml" ? m.en : m.ml}</span>
                  <span className="tabular ml-auto font-sans text-[0.88rem] font-normal text-ink-mute">{u.countIn(byMonth.get(m.key)!.length)}</span>
                </h3>
                <FestivalList items={byMonth.get(m.key)!} locale={locale} dict={dict} />
              </div>
            ))}
          </section>
        )}

        {rest.length > 0 && (
          <section aria-labelledby="other-timing" className="mt-16">
            <h2 id="other-timing" className="h-section mb-5">{dict.festivals.otherTiming}</h2>
            <FestivalList items={rest} locale={locale} dict={dict} />
          </section>
        )}
      </div>
    </>
  );
}
