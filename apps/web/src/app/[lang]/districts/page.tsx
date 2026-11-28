import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/Section";
import { CoverageTable } from "@/components/CoverageTable";
import { ArrowIcon } from "@/components/icons";
import { getDictionary } from "@/i18n";
import { getCoverage } from "@/lib/data";
import { localText } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.districts.title, description: dict.districts.lead, alternates: languageAlternates("/districts") };
}

export default async function DistrictsPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const coverage = await getCoverage();
  return (
    <>
      <PageIntro eyebrow={dict.home.eyebrow} title={dict.districts.title} lead={dict.districts.lead} />
      <div className="container-page py-10">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coverage.map((d, i) => {
            const documented = d.source_supported + d.human_reviewed + d.published;
            const leads = d.candidates + d.in_research;
            return (
              <li key={d.district_slug}>
                <Link href={`/${locale}/districts/${d.district_slug}`} className="group flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 no-underline shadow-card transition-colors hover:border-line-strong">
                  <span className="text-[0.78rem] font-semibold text-ink-mute" lang="en">{String(i + 1).padStart(2, "0")}</span>
                  <span className="mt-1 font-display text-[1.35rem] font-semibold group-hover:text-laterite-deep">{localText(d.district_name_en, d.district_name_local, locale)}</span>
                  {locale === "en" && d.district_name_local.ml && <span className="text-[0.9rem] text-ink-mute" lang="ml">{d.district_name_local.ml}</span>}
                  {locale === "ml" && <span className="text-[0.9rem] text-ink-mute" lang="en">{d.district_name_en}</span>}
                  <span className="mt-4 flex items-baseline gap-4 text-[0.9rem] text-ink-soft">
                    <span><strong className={`font-display text-[1.5rem] ${documented ? "text-grove" : "text-ink-mute"}`} lang="en">{documented}</strong> {dict.districts.documented}</span>
                    <span><strong className="font-display text-[1.5rem] text-brass" lang="en">{leads}</strong> {dict.districts.leads}</span>
                  </span>
                  <span className="mt-auto flex items-center gap-1 pt-4 text-[0.88rem] font-semibold text-laterite">
                    {dict.common.readMore} <ArrowIcon size={15} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        <section className="mt-14" aria-labelledby="coverage">
          <h2 id="coverage" className="text-[1.6rem]">{dict.districts.coverageTitle}</h2>
          <div className="rule-brass mt-3" />
          <p className="mt-3 max-w-2xl text-ink-soft">{dict.home.coverageNote}</p>
          <CoverageTable coverage={coverage} locale={locale} dict={dict} />
        </section>
      </div>
    </>
  );
}
