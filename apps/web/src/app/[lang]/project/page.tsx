import { Database } from "lucide-react";
import type { Metadata } from "next";
import { CreatorCard } from "@/components/CreatorCard";
import { MoreLink, PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { projectStrings } from "@/i18n/project";
import { getCoverage, getFestivals, getSiteCards, getSources, getStats } from "@/lib/data";
import { formatDate, formatNumber } from "@/lib/format";
import { listedMeta } from "@/lib/listed";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import { savedCopyDate } from "@/lib/snapshot";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = projectStrings(locale);
  return pageMeta(locale, "/project", { title: t.title, description: t.lead });
}

/** What was built, what the research found and how the site works. Every number comes from the data. */
export default async function ProjectPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const t = projectStrings(locale);
  const [cards, stats, coverage, festivals, sources] = await Promise.all([getSiteCards(), getStats(), getCoverage(), getFestivals(), getSources()]);
  const n = formatNumber;
  const sum = (pick: (d: (typeof coverage)[number]) => number) => coverage.reduce((a, d) => a + Number(pick(d) ?? 0), 0);
  const reviewed = cards.filter((c) => c.status === "human_reviewed" || c.status === "published").length;
  const photos = cards.filter((c) => c.image_url).length;
  const saved = savedCopyDate();
  const savedOn = saved ? formatDate(saved, locale) : null;

  const glance: { value: number; label: string }[] = [
    { value: cards.length, label: t.glance.records },
    { value: stats.claims, label: t.glance.statements },
    { value: stats.sources, label: t.glance.sources },
    { value: festivals.length, label: t.glance.festivals },
    { value: photos, label: t.glance.photos },
    { value: stats.districtsStarted, label: t.glance.districts(n(coverage.length)) },
    { value: listedMeta.counts.listed, label: t.glance.listed },
    { value: reviewed, label: t.glance.reviewed },
  ];

  const findings = t.findings({
    records: n(cards.length),
    districts: n(stats.districtsStarted),
    candidates: n(sum((d) => d.candidates)),
    inResearch: n(sum((d) => d.in_research)),
    listed: n(listedMeta.counts.listed),
    osmMatched: n(listedMeta.counts.documented_here),
    osmElements: n(listedMeta.counts.elements),
    mlNames: n(cards.filter((c) => c.name_ml).length),
    photos: n(photos),
    approximate: n(cards.filter((c) => c.lat != null && c.location_accuracy !== "exact_structure" && c.location_accuracy !== "premises").length),
    positioned: n(cards.filter((c) => c.lat != null).length),
    sources: n(sources.length),
    strongSources: n(sources.filter((s) => s.reliability === "high" || s.reliability === "medium").length),
    mlSources: n(sources.filter((s) => s.language_codes?.includes("ml")).length),
  });

  return (
    <>
      <PageIntro title={t.title} lead={t.lead} kicker={t.kicker} crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/about`, label: dict.ui.nav.project }]} crumbsLabel={dict.ui.common.breadcrumb} />
      <div className="container-page py-10 md:py-14">
        <section aria-labelledby="glance">
          <h2 id="glance" className="h-section">{t.glanceTitle}</h2>
          <dl className="mt-6 grid grid-cols-2 border-l border-t border-line md:grid-cols-4">
            {glance.map((g) => (
              <div key={g.label} className="flex flex-col-reverse justify-end gap-1.5 border-b border-r border-line px-4 py-5 md:px-6">
                <dt className="text-[0.92rem] leading-snug text-ink-soft">{g.label}</dt>
                <dd className="tabular font-display text-[2rem] leading-none text-brand md:text-[2.4rem]" lang="en">{n(g.value)}</dd>
              </div>
            ))}
          </dl>
          <p className="measure mt-4 text-[0.93rem] text-ink-mute">{t.reviewedNote}</p>
        </section>

        <section aria-labelledby="why" className="mt-16 grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="why" className="h-section">{t.problemTitle}</h2>
          <div className="prose-read space-y-5">
            {t.problem.map((p) => (<p key={p.slice(0, 24)}>{p}</p>))}
          </div>
        </section>

        <section aria-labelledby="findings" className="mt-16 grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <div>
            <h2 id="findings" className="h-section">{t.findingsTitle}</h2>
            <p className="mt-2.5 text-[0.95rem] text-ink-soft">{t.findingsLead}</p>
          </div>
          <ol className="border-b border-line">
            {findings.map((f, i) => (
              <li key={f.title} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-line py-5">
                <span className="tabular font-display text-[1.3rem] leading-7 text-accent" lang="en" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-[1.18rem]">{f.title}</h3>
                  <p className="measure mt-1.5 text-ink-soft">{f.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="built" className="mt-16">
          <div className="grid gap-x-14 gap-y-3 lg:grid-cols-[0.6fr_1.4fr]">
            <h2 id="built" className="h-section">{t.builtTitle}</h2>
            <p className="measure text-ink-soft">{t.builtLead}</p>
          </div>
          <ul className="mt-6 grid gap-x-10 border-b border-line md:grid-cols-2">
            {t.built.map((b) => (
              <li key={b.title} className="border-t border-line py-5">
                <h3 className="text-[1.12rem]">{b.title}</h3>
                <p className="mt-1.5 text-[0.98rem] text-ink-soft">{b.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="principles" className="mt-16 grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="principles" className="h-section">{t.principlesTitle}</h2>
          <div>
            <p className="prose-read">{t.principlesBody}</p>
            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-1">
              <MoreLink href={`/${locale}/about/methodology`}>{t.readMethod}</MoreLink>
              <MoreLink href={`/${locale}/sources`}>{t.readSources}</MoreLink>
            </div>
          </div>
        </section>

        <section id="backend" aria-labelledby="backend-title" className="mt-16 grid scroll-mt-24 gap-x-14 gap-y-5 rounded-[var(--radius-panel)] bg-sunken/70 p-6 md:p-10 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="backend-title" className="h-section flex items-start gap-3">
            <Database size={24} aria-hidden="true" className="mt-1 shrink-0 text-accent" />
            {t.backendTitle}
          </h2>
          <div className="measure space-y-3 text-ink-soft">
            {(savedOn ? t.backend(savedOn) : t.backendLive).map((p) => (<p key={p.slice(0, 24)}>{p}</p>))}
          </div>
        </section>

        <section aria-labelledby="creator" className="mt-16 grid gap-x-14 gap-y-5 border-t border-line pt-10 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="creator" className="h-sub">{t.creatorTitle}</h2>
          <CreatorCard dict={dict} locale={locale} />
        </section>
      </div>
    </>
  );
}
