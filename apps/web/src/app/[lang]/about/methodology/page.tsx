import type { Metadata } from "next";
import { CoverageTable } from "@/components/CoverageTable";
import { MoreLink, PageIntro } from "@/components/Section";
import { StatusLegend } from "@/components/StatusChip";
import { JumpNav } from "@/components/StatementList";
import { getDictionary } from "@/i18n";
import { getCoverage } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import type { RecordStatus } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/about/methodology", { title: dict.ui.about.methodTitle, description: dict.ui.about.methodLead });
}

/** A titled list of plain statements about how the record works. */
function Points({ id, title, items, row, children }: { id: string; title: string; items: string[]; row: string; children?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className={`mt-16 scroll-mt-24 ${row}`}>
      <h2 id={`h-${id}`} className="h-section">{title}</h2>
      <div>
        <ul className="measure border-b border-line">
          {items.map((line) => (<li key={line} className="border-t border-line py-3.5 text-ink-soft">{line}</li>))}
        </ul>
        {children}
      </div>
    </section>
  );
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
            { id: "today", label: u.todayTitle },
            { id: "labels", label: a.statusTitle },
            { id: "stages", label: a.stagesTitle },
            { id: "which-sources", label: a.sourcesTitle },
            { id: "differ", label: u.differTitle },
            { id: "publication", label: u.publishTitle },
            { id: "contributions", label: u.contribTitle },
            { id: "guidelines", label: u.guideTitle },
            { id: "history", label: u.historyTitle },
            { id: "ai", label: a.aiTitle },
            { id: "rights", label: a.rightsTitle },
            { id: "limits", label: u.limitsTitle },
            { id: "coverage", label: a.coverageTitle },
          ]}
        />

        {/* Said first, and plainly: what has not been reviewed. */}
        <section id="today" aria-labelledby="h-today" className="mt-10 scroll-mt-24 rounded-[var(--radius-panel)] border border-line-strong bg-sunken/70 px-5 py-6 md:px-8">
          <div className={row}>
            <h2 id="h-today" className="h-section">{u.todayTitle}</h2>
            <ul className="measure">
              {u.today.map((line, i) => (<li key={line} className={`py-3 text-ink ${i ? "border-t border-line" : "pt-0"}`}>{line}</li>))}
            </ul>
          </div>
        </section>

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
            <p className="measure mt-4 text-ink-soft"><span className="font-semibold text-ink">{u.registryTitle}.</span> {u.registryBody}</p>
            <div className="mt-4"><MoreLink href={`/${locale}/sources`}>{dict.sources.title}</MoreLink></div>
          </div>
        </section>

        <Points id="differ" title={u.differTitle} items={u.differ} row={row} />
        <Points id="publication" title={u.publishTitle} items={u.publish} row={row} />
        <Points id="contributions" title={u.contribTitle} items={u.contrib} row={row}>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
            <MoreLink href={`/${locale}/contribute`}>{dict.ui.nav.contribute}</MoreLink>
            <MoreLink href={`/${locale}/about/policies#corrections`}>{u.readCorrections}</MoreLink>
          </div>
        </Points>
        <Points id="guidelines" title={u.guideTitle} items={u.guide} row={row} />
        <Points id="history" title={u.historyTitle} items={u.history} row={row} />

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

        <Points id="limits" title={u.limitsTitle} items={u.limits} row={row} />

        <section id="coverage" aria-labelledby="h-coverage" className="mt-16 scroll-mt-24">
          <h2 id="h-coverage" className="h-section">{a.coverageTitle}</h2>
          <p className="measure mt-2.5 text-ink-soft">{dict.home.coverageNote}</p>
          <CoverageTable coverage={coverage} locale={locale} dict={dict} />
        </section>
      </div>
    </>
  );
}
