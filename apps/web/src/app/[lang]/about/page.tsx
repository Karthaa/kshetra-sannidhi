import type { Metadata } from "next";
import Link from "next/link";
import { CoverageTable } from "@/components/CoverageTable";
import { PageIntro } from "@/components/Section";
import { StatusLegend } from "@/components/StatusChip";
import { getDictionary } from "@/i18n";
import { getCoverage } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import type { RecordStatus } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.about.title, description: dict.about.lead, alternates: languageAlternates("/about") };
}

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-14 first:mt-0">
      <h2 id={id} className="text-[1.6rem]">{title}</h2>
      <div className="rule-brass mt-3" />
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function AboutPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const coverage = await getCoverage();
  const a = dict.about;
  return (
    <>
      <PageIntro eyebrow={dict.brand.tagline} title={a.title} lead={a.lead} />
      <div className="container-page py-10">
        <Block id="principles" title={a.principlesTitle}>
          <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {a.principles.map((p, i) => (
              <li key={p.title} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
                <span className="font-display text-[1.5rem] font-semibold text-brass" lang="en">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-1 text-[1.15rem]">{p.title}</h3>
                <p className="mt-2 text-[0.96rem] text-ink-soft">{p.body}</p>
              </li>
            ))}
          </ol>
        </Block>

        <Block id="labels" title={a.statusTitle}>
          <StatusLegend dict={dict} />
        </Block>

        <Block id="stages" title={a.stagesTitle}>
          <ol className="relative space-y-0 border-l-2 border-brass/30 pl-6">
            {a.stages.map((s) => (
              <li key={s.key} className="relative pb-6 last:pb-0">
                <span className="absolute -left-[1.95rem] top-1.5 h-3 w-3 rounded-full border-2 border-brass bg-paper" aria-hidden="true" />
                <h3 className="text-[1.08rem]">{dict.recordStatus[s.key as RecordStatus]}</h3>
                <p className="mt-1 max-w-2xl text-[0.96rem] text-ink-soft">{s.body}</p>
              </li>
            ))}
          </ol>
        </Block>

        <div className="mt-14 grid gap-x-12 gap-y-12 lg:grid-cols-2">
          <section aria-labelledby="ai">
            <h2 id="ai" className="text-[1.4rem]">{a.aiTitle}</h2>
            <div className="rule-brass mt-3" />
            <p className="mt-4 text-ink-soft">{a.aiBody}</p>
          </section>
          <section aria-labelledby="which-sources">
            <h2 id="which-sources" className="text-[1.4rem]">{a.sourcesTitle}</h2>
            <div className="rule-brass mt-3" />
            <p className="mt-4 text-ink-soft">{a.sourcesBody}</p>
            <p className="mt-3"><Link href={`/${locale}/sources`} className="link-quiet font-medium">{dict.sources.title}</Link></p>
          </section>
          <section aria-labelledby="rights">
            <h2 id="rights" className="text-[1.4rem]">{a.rightsTitle}</h2>
            <div className="rule-brass mt-3" />
            <p className="mt-4 text-ink-soft">{a.rightsBody}</p>
          </section>
          <section aria-labelledby="name">
            <h2 id="name" className="text-[1.4rem]">{a.nameTitle}</h2>
            <div className="rule-brass mt-3" />
            <p className="mt-4 text-ink-soft">{a.nameBody}</p>
          </section>
        </div>

        <Block id="coverage" title={a.coverageTitle}>
          <p className="max-w-2xl text-ink-soft">{dict.home.coverageNote}</p>
          <CoverageTable coverage={coverage} locale={locale} dict={dict} />
        </Block>
      </div>
    </>
  );
}
