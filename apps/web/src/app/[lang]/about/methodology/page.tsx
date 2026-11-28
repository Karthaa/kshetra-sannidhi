import type { Metadata } from "next";
import { CoverageTable } from "@/components/CoverageTable";
import { MoreLink, PageIntro } from "@/components/Section";
import { StatusLegend } from "@/components/StatusChip";
import { JumpNav } from "@/components/StatementList";
import { getDictionary } from "@/i18n";
import { getCoverage } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import type { RecordStatus } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.ui.about.methodTitle, description: dict.ui.about.methodLead, alternates: languageAlternates("/about/methodology") };
}

export default async function MethodologyPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const a = dict.about;
  const u = dict.ui.about;
  const coverage = await getCoverage();
  const row = "grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]";
  return (
    <>
      <PageIntro
        title={u.methodTitle}
        lead={u.methodLead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/about`, label: dict.ui.nav.about }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-8 md:py-10">
        <JumpNav
          label={u.methodTitle}
          items={[
            { id: "labels", label: a.statusTitle },
            { id: "stages", label: a.stagesTitle },
            { id: "which-sources", label: a.sourcesTitle },
            { id: "ai", label: a.aiTitle },
            { id: "rights", label: a.rightsTitle },
            { id: "coverage", label: a.coverageTitle },
          ]}
        />

        <section id="labels" aria-labelledby="h-labels" className={`mt-12 scroll-mt-24 ${row}`}>
          <h2 id="h-labels" className="h-section">{a.statusTitle}</h2>
          <div className="border-b border-line"><StatusLegend dict={dict} /></div>
        </section>

        <section id="stages" aria-labelledby="h-stages" className={`mt-16 scroll-mt-24 ${row}`}>
          <h2 id="h-stages" className="h-section">{a.stagesTitle}</h2>
          <ol className="border-b border-line">
            {a.stages.map((s, i) => (
              <li key={s.key} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-line py-4">
                <span className="tabular font-display text-[1.3rem] leading-7 text-accent" lang="en" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-[1.12rem]">{dict.recordStatus[s.key as RecordStatus]}</h3>
                  <p className="measure mt-1 text-ink-soft">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="which-sources" aria-labelledby="h-which-sources" className={`mt-16 scroll-mt-24 ${row}`}>
          <h2 id="h-which-sources" className="h-section">{a.sourcesTitle}</h2>
          <div>
            <p className="prose-read">{a.sourcesBody}</p>
            <div className="mt-4"><MoreLink href={`/${locale}/sources`}>{dict.sources.title}</MoreLink></div>
          </div>
        </section>

        <section id="ai" aria-labelledby="h-ai" className={`mt-16 scroll-mt-24 ${row}`}>
          <h2 id="h-ai" className="h-section">{a.aiTitle}</h2>
          <p className="prose-read">{a.aiBody}</p>
        </section>

        <section id="rights" aria-labelledby="h-rights" className={`mt-16 scroll-mt-24 ${row}`}>
          <h2 id="h-rights" className="h-section">{a.rightsTitle}</h2>
          <div>
            <p className="prose-read">{a.rightsBody}</p>
            <div className="mt-4"><MoreLink href={`/${locale}/about/policies`}>{u.readPolicies}</MoreLink></div>
          </div>
        </section>

        <section id="coverage" aria-labelledby="h-coverage" className="mt-16 scroll-mt-24">
          <h2 id="h-coverage" className="h-section">{a.coverageTitle}</h2>
          <p className="measure mt-2.5 text-ink-soft">{dict.home.coverageNote}</p>
          <CoverageTable coverage={coverage} locale={locale} dict={dict} />
        </section>
      </div>
    </>
  );
}
