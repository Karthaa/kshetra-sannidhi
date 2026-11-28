import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/Section";
import { InfoIcon } from "@/components/icons";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { getFestivals } from "@/lib/data";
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
    <ul className="mt-4 grid gap-4 md:grid-cols-2">
      {items.map((f) => {
        const where = siteName(f.site, locale);
        return (
          <li key={f.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h3 className="text-[1.12rem]">{localText(f.name_en, f.name_local, locale)}</h3>
            {f.timing_text && <p className="mt-1.5 text-[0.95rem] text-ink-soft" lang="en">{f.timing_text}</p>}
            <p className="mt-3 text-[0.9rem]">
              <span className="text-ink-mute">{dict.festivals.at} </span>
              <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-medium" lang={where.lang}>{where.text}</Link>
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
  const festivals = await getFestivals();
  const byMonth = new Map<string, FestivalListing[]>();
  const rest: FestivalListing[] = [];
  for (const f of festivals) {
    const key = malayalamMonthOf(f.timing_text);
    if (key) byMonth.set(key, [...(byMonth.get(key) ?? []), f]);
    else rest.push(f);
  }
  const months = ML_MONTHS.filter((m) => byMonth.has(m.key));

  return (
    <>
      <PageIntro eyebrow={dict.home.eyebrow} title={dict.festivals.title} lead={dict.festivals.lead} />
      <div className="container-page py-10">
        {festivals.length === 0 && <p className="text-ink-mute">{dict.festivals.none}</p>}

        {months.length > 0 && (
          <section aria-labelledby="by-month">
            <h2 id="by-month" className="text-[1.6rem]">{dict.festivals.byMonth}</h2>
            <div className="rule-brass mt-3" />
            <p className="mt-3 flex items-start gap-2 text-[0.9rem] text-ink-mute">
              <InfoIcon size={15} className="mt-[0.25rem] shrink-0" />
              {dict.festivals.monthNote}
            </p>
            <nav aria-label={dict.festivals.byMonth} className="mt-5 flex flex-wrap gap-2">
              {months.map((m) => (
                <a key={m.key} href={`#${m.key}`} className="rounded-full border border-line-strong bg-surface px-3 py-1 text-[0.88rem] font-medium no-underline hover:border-laterite hover:text-laterite-deep">
                  {locale === "ml" ? m.ml : m.en} <span className="text-ink-mute" lang="en">{byMonth.get(m.key)!.length}</span>
                </a>
              ))}
            </nav>
            {months.map((m) => (
              <div key={m.key} id={m.key} className="mt-10 scroll-mt-6">
                <h3 className="flex items-baseline gap-3 text-[1.35rem]">
                  <span>{locale === "ml" ? m.ml : m.en}</span>
                  <span className="text-[1rem] font-normal text-ink-mute" lang={locale === "ml" ? "en" : "ml"}>{locale === "ml" ? m.en : m.ml}</span>
                </h3>
                <FestivalList items={byMonth.get(m.key)!} locale={locale} dict={dict} />
              </div>
            ))}
          </section>
        )}

        {rest.length > 0 && (
          <section aria-labelledby="other-timing" className="mt-14">
            <h2 id="other-timing" className="text-[1.6rem]">{dict.festivals.otherTiming}</h2>
            <div className="rule-brass mt-3" />
            <FestivalList items={rest} locale={locale} dict={dict} />
          </section>
        )}
      </div>
    </>
  );
}
