import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/Section";
import { CardGrid, TempleCard } from "@/components/TempleCard";
import { getDictionary } from "@/i18n";
import { getCoverage, getSiteCards } from "@/lib/data";
import { localText } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";

export async function generateStaticParams() {
  const coverage = await getCoverage();
  return coverage.length ? coverage.map((d) => ({ slug: d.district_slug })) : [{ slug: "thiruvananthapuram" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/districts/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const d = (await getCoverage()).find((x) => x.district_slug === slug);
  if (!d) return { title: dict.common.notFoundTitle };
  return { title: dict.districts.sitesIn(localText(d.district_name_en, d.district_name_local, locale)), alternates: languageAlternates(`/districts/${slug}`) };
}

export default async function DistrictPage({ params }: PageProps<"/[lang]/districts/[slug]">) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const [coverage, cards] = await Promise.all([getCoverage(), getSiteCards()]);
  const d = coverage.find((x) => x.district_slug === slug);
  if (!d) notFound();
  const name = localText(d.district_name_en, d.district_name_local, locale);
  const sites = cards.filter((c) => c.district_slug === slug);
  const stages = [
    { n: d.candidates, label: dict.districts.stageCandidate },
    { n: d.in_research, label: dict.districts.stageResearch },
    { n: d.source_supported, label: dict.districts.stageSupported },
    { n: d.human_reviewed, label: dict.districts.stageReviewed },
    { n: d.published, label: dict.districts.stagePublished },
  ];
  return (
    <>
      <PageIntro eyebrow={dict.districts.title} title={dict.districts.sitesIn(name)}>
        <p className="mt-2 text-[1.1rem] text-ink-mute" lang={locale === "en" ? "ml" : "en"}>
          {locale === "en" ? d.district_name_local.ml : d.district_name_en}
        </p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
          {stages.map((s) => (
            <div key={s.label} className="border-l-2 border-brass/40 pl-3">
              <dd className={`font-display text-[1.6rem] font-semibold leading-none ${s.n ? "text-laterite" : "text-line-strong"}`} lang="en">{s.n}</dd>
              <dt className="mt-1 text-[0.82rem] text-ink-mute">{s.label}</dt>
            </div>
          ))}
        </dl>
      </PageIntro>
      <div className="container-page py-10">
        {sites.length > 0 ? (
          <CardGrid>
            {sites.map((s) => (<TempleCard key={s.id} site={s} locale={locale} dict={dict} />))}
          </CardGrid>
        ) : (
          <div className="rounded-[var(--radius-card)] border border-dashed border-line-strong bg-paper-deep/40 p-10 text-center">
            <h2 className="text-[1.4rem]">{dict.districts.none}</h2>
            <p className="mx-auto mt-2 max-w-md text-ink-soft">{dict.home.coverageNote}</p>
            <Link href={`/${locale}/contribute`} className="btn btn-primary mt-5">{dict.home.contributeButton}</Link>
          </div>
        )}
        <p className="mt-10"><Link href={`/${locale}/districts`} className="link-quiet font-medium">{dict.districts.backAll}</Link></p>
      </div>
    </>
  );
}
