import { Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid, RecordCard } from "@/components/RecordCard";
import { EmptyState, MoreLink, PageIntro, ShareRow } from "@/components/Section";
import { TempleMark } from "@/components/icons";
import { getDictionary } from "@/i18n";
import { getCoverage, getDeityFacets, getFestivals, getSiteCards } from "@/lib/data";
import { listedStrings } from "@/i18n/listed";
import { formatNumber, localText, siteName } from "@/lib/format";
import { listedMeta } from "@/lib/listed";
import { getLocale } from "@/lib/locale";
import { absoluteUrl, pageMeta } from "@/lib/meta";

export async function generateStaticParams() {
  const coverage = await getCoverage();
  return coverage.length ? coverage.map((d) => ({ slug: d.district_slug })) : [{ slug: "thiruvananthapuram" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/districts/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const d = (await getCoverage()).find((x) => x.district_slug === slug);
  if (!d) return { title: dict.common.notFoundTitle };
  return pageMeta(locale, `/districts/${slug}`, { title: dict.districts.sitesIn(localText(d.district_name_en, d.district_name_local, locale)) });
}

export default async function DistrictPage({ params }: PageProps<"/[lang]/districts/[slug]">) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const u = dict.ui.districts;
  const listed = listedStrings(locale);
  const [coverage, cards, festivals, facets] = await Promise.all([getCoverage(), getSiteCards(), getFestivals(), getDeityFacets()]);
  const d = coverage.find((x) => x.district_slug === slug);
  if (!d) notFound();
  const name = localText(d.district_name_en, d.district_name_local, locale);
  const sites = cards.filter((c) => c.district_slug === slug);
  const siteSlugs = new Set(sites.map((s) => s.slug));
  const here = festivals.filter((f) => siteSlugs.has(f.site.slug));
  const deityCounts = new Map<string, number>();
  for (const s of sites) if (s.deity_slug) deityCounts.set(s.deity_slug, (deityCounts.get(s.deity_slug) ?? 0) + 1);
  const deities = facets.filter((f) => deityCounts.has(f.slug)).sort((a, b) => (deityCounts.get(b.slug) ?? 0) - (deityCounts.get(a.slug) ?? 0) || a.name_en.localeCompare(b.name_en));
  const leads = d.candidates + d.in_research;
  const stages = [
    { n: d.candidates, label: dict.districts.stageCandidate },
    { n: d.in_research, label: dict.districts.stageResearch },
    { n: d.source_supported, label: dict.districts.stageSupported },
    { n: d.human_reviewed, label: dict.districts.stageReviewed },
    { n: d.published, label: dict.districts.stagePublished },
  ];
  const located = sites.some((s) => s.lat != null);

  return (
    <>
      <PageIntro
        title={dict.districts.sitesIn(name)}
        sub={locale === "en" ? (d.district_name_local.ml ? { text: d.district_name_local.ml, lang: "ml" } : undefined) : { text: d.district_name_en, lang: "en" }}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/districts`, label: dict.districts.title }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      >
        <dl className="mt-7 flex flex-wrap gap-x-9 gap-y-4">
          {stages.map((s) => (
            <div key={s.label}>
              <dd className={`tabular font-display text-[1.7rem] leading-none ${s.n ? "text-ink" : "text-ink-mute"}`} lang="en">{s.n}</dd>
              <dt className="mt-1.5 text-[0.84rem] text-ink-mute">{s.label}</dt>
            </div>
          ))}
        </dl>
      </PageIntro>

      <div className="container-page py-10 md:py-12">
        {sites.length > 0 ? (
          <section aria-labelledby="records">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <h2 id="records" className="h-section">{u.recordsHere}</h2>
              {located && <MoreLink href={`/${locale}/map`}>{u.onMap}</MoreLink>}
            </div>
            <CardGrid>
              {sites.map((s) => (<RecordCard key={s.id} site={s} locale={locale} dict={dict} />))}
            </CardGrid>
          </section>
        ) : (
          <EmptyState title={dict.districts.none} body={dict.home.coverageNote} icon={<TempleMark size={30} />}>
            <Link href={`/${locale}/contribute?topic=new_site`} className="btn btn-primary">{dict.home.contributeButton}</Link>
          </EmptyState>
        )}

        {leads > 0 && <p className="mt-8 text-[0.95rem] text-ink-mute">{u.leadsNote(leads)}</p>}

        {(listedMeta.by_district[slug] ?? 0) > 0 && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-sunken/50 px-5 py-4">
            <p className="text-[0.96rem] text-ink-soft">{listed.districtNote(formatNumber(listedMeta.by_district[slug]), name)}</p>
            <Link href={`/${locale}/listed?district=${slug}`} className="btn btn-secondary btn-sm">{listed.districtLink}</Link>
          </div>
        )}

        {(deities.length > 0 || here.length > 0) && (
          <div className="mt-16 grid gap-x-14 gap-y-12 lg:grid-cols-[0.8fr_1.2fr]">
            {deities.length > 0 && (
              <section aria-labelledby="deities-here">
                <h2 id="deities-here" className="h-sub">{u.deitiesHere}</h2>
                <ul className="mt-4 border-b border-line">
                  {deities.map((f) => (
                    <li key={f.slug} className="border-t border-line">
                      <Link href={`/${locale}/deities/${f.slug}`} className="group flex min-h-12 items-baseline justify-between gap-3 py-2.5 no-underline">
                        <span className="font-display text-[1.1rem] transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{localText(f.name_en, f.name_local, locale)}</span>
                        <span className="tabular text-[0.88rem] text-ink-mute">{dict.ui.search.placesIn(deityCounts.get(f.slug) ?? 0)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {here.length > 0 && (
              <section aria-labelledby="festivals-here">
                <h2 id="festivals-here" className="h-sub">{u.festivalsHere}</h2>
                <ul className="mt-4 border-b border-line">
                  {here.map((f) => {
                    const where = siteName(f.site, locale);
                    return (
                      <li key={f.id} className="border-t border-line py-3">
                        <p className="font-display text-[1.08rem] leading-snug"><Link href={`/${locale}/festivals/${f.slug}`} className="link-quiet">{localText(f.name_en, f.name_local, locale)}</Link></p>
                        {f.timing_text && <p className="text-[0.93rem] text-ink-soft" lang="en">{f.timing_text}</p>}
                        <p className="mt-0.5 text-[0.9rem]">
                          <span className="text-ink-mute">{dict.festivals.at} </span>
                          <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-[0.86rem] text-ink-mute">{dict.ui.record.festivalsLead}</p>
              </section>
            )}
          </div>
        )}

        <ShareRow title={dict.districts.sitesIn(name)} url={absoluteUrl(locale, `/districts/${d.district_slug}`)} dict={dict} className="mt-14" />

        <p className="mt-6 flex items-center gap-2">
          <MapIcon size={17} aria-hidden="true" className="text-ink-mute" />
          <Link href={`/${locale}/districts`} className="link-quiet font-semibold">{dict.districts.backAll}</Link>
        </p>
      </div>
    </>
  );
}
