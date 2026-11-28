import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CoverageTable } from "@/components/CoverageTable";
import { PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { getCoverage } from "@/lib/data";
import { localText } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/districts", { title: dict.districts.title, description: dict.districts.lead });
}

export default async function DistrictsPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const coverage = await getCoverage();
  return (
    <>
      <PageIntro title={dict.districts.title} lead={dict.districts.lead} />
      <div className="container-page py-10 md:py-12">
        <p className="text-[0.93rem] text-ink-mute">{dict.ui.districts.orderNote}</p>
        <ol className="mt-4 grid gap-x-14 border-b border-line lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-7">
          {coverage.map((d, i) => {
            const documented = d.source_supported + d.human_reviewed + d.published;
            const leads = d.candidates + d.in_research;
            return (
              <li key={d.district_slug} className="border-t border-line">
                <Link href={`/${locale}/districts/${d.district_slug}`} className="group flex items-center gap-4 py-4 no-underline">
                  <span className="tabular w-6 shrink-0 self-start pt-1.5 text-[0.82rem] text-ink-mute" lang="en" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[1.4rem] leading-snug transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{localText(d.district_name_en, d.district_name_local, locale)}</span>
                    {locale === "en" && d.district_name_local.ml && <span className="block font-display text-[1rem] text-ink-soft" lang="ml">{d.district_name_local.ml}</span>}
                    {locale === "ml" && <span className="block font-display text-[1rem] text-ink-soft" lang="en">{d.district_name_en}</span>}
                  </span>
                  <span className="tabular shrink-0 text-right text-[0.9rem] text-ink-mute">
                    <span className="block"><strong className={`text-[1.05rem] font-semibold ${documented ? "text-ink" : ""}`} lang="en">{documented}</strong> {dict.districts.documented}</span>
                    <span className="block"><span lang="en">{leads}</span> {dict.districts.leads}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-line-strong transition-[color,transform] duration-[var(--duration-base)] ease-[var(--ease-out-soft)] group-hover:translate-x-0.5 group-hover:text-brand" />
                </Link>
              </li>
            );
          })}
        </ol>

        <section className="mt-16" aria-labelledby="coverage">
          <h2 id="coverage" className="h-section">{dict.districts.coverageTitle}</h2>
          <p className="measure mt-2.5 text-ink-soft">{dict.home.coverageNote}</p>
          <CoverageTable coverage={coverage} locale={locale} dict={dict} />
        </section>
      </div>
    </>
  );
}
