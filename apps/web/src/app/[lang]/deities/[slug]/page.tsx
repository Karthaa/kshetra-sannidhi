import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid, RecordCard } from "@/components/RecordCard";
import { EmptyState, PageIntro, ShareRow } from "@/components/Section";
import { LampMark } from "@/components/icons";
import { getDictionary } from "@/i18n";
import { getDeityFacets, getDeityLinks, getSiteCards } from "@/lib/data";
import { localText, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { absoluteUrl, pageMeta } from "@/lib/meta";

export async function generateStaticParams() {
  const facets = await getDeityFacets();
  return facets.length ? facets.map((f) => ({ slug: f.slug })) : [{ slug: "shiva" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/deities/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const f = (await getDeityFacets()).find((x) => x.slug === slug);
  if (!f) return { title: dict.common.notFoundTitle };
  return pageMeta(locale, `/deities/${slug}`, { title: localText(f.name_en, f.name_local, locale), description: dict.ui.deities.presidingAt(f.site_count) });
}

export default async function DeityPage({ params }: PageProps<"/[lang]/deities/[slug]">) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const u = dict.ui.deities;
  const [facets, cards, links] = await Promise.all([getDeityFacets(), getSiteCards(), getDeityLinks()]);
  const f = facets.find((x) => x.slug === slug);
  if (!f) notFound();

  const name = localText(f.name_en, f.name_local, locale);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const presiding = cards.filter((c) => c.deity_slug === slug);
  const named = presiding.filter((c) => c.deity_local_name && c.deity_local_name.toLowerCase() !== f.name_en.toLowerCase());
  const presidingIds = new Set(presiding.map((c) => c.id));
  const also = [...new Set(links.filter((l) => l.deity_slug === slug && l.role === "subsidiary" && !presidingIds.has(l.site_id)).map((l) => l.site_id))]
    .map((id) => byId.get(id))
    .filter((c): c is NonNullable<typeof c> => !!c);
  const districts = new Map<string, { name: string; n: number; sort: number }>();
  for (const c of presiding) {
    const cur = districts.get(c.district_slug) ?? { name: localText(c.district_name_en, c.district_name_local, locale), n: 0, sort: c.district_sort };
    cur.n += 1;
    districts.set(c.district_slug, cur);
  }

  return (
    <>
      <PageIntro
        title={name}
        sub={locale === "en" ? (f.name_local.ml ? { text: f.name_local.ml, lang: "ml" } : undefined) : f.name_local.ml ? { text: f.name_en, lang: "en" } : undefined}
        lead={u.presidingAt(presiding.length)}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/deities`, label: u.title }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-10 md:py-12">
        <section aria-labelledby="places">
          <h2 id="places" className="h-section mb-6">{u.placesTitle}</h2>
          {presiding.length > 0 ? (
            <CardGrid>
              {presiding.map((s) => (<RecordCard key={s.id} site={s} locale={locale} dict={dict} />))}
            </CardGrid>
          ) : (
            <EmptyState title={u.none} icon={<LampMark size={30} />} />
          )}
        </section>

        <div className="mt-16 grid gap-x-14 gap-y-12 lg:grid-cols-2">
          {named.length > 0 && (
            <section aria-labelledby="local-names">
              <h2 id="local-names" className="h-sub">{u.localNamesTitle}</h2>
              <p className="mt-1.5 text-[0.93rem] text-ink-mute">{u.localNamesLead}</p>
              <dl className="mt-4 border-b border-line">
                {named.map((c) => {
                  const where = siteName(c, locale);
                  return (
                    <div key={c.id} className="grid gap-x-4 border-t border-line py-3 sm:grid-cols-[11rem_1fr]">
                      <dt className="font-display text-[1.1rem]" lang="en">{c.deity_local_name}</dt>
                      <dd className="text-[0.95rem]">
                        <Link href={`/${locale}/temples/${c.slug}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
                        <span className="text-ink-mute">, {localText(c.district_name_en, c.district_name_local, locale)}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          )}

          <div className="space-y-12">
            {districts.size > 0 && (
              <section aria-labelledby="deity-districts">
                <h2 id="deity-districts" className="h-sub">{u.districtsTitle}</h2>
                <ul className="mt-4 border-b border-line">
                  {[...districts.entries()].sort((a, b) => a[1].sort - b[1].sort).map(([dSlug, d]) => (
                    <li key={dSlug} className="border-t border-line">
                      <Link href={`/${locale}/temples?district=${dSlug}&deity=${slug}`} className="group flex min-h-12 items-baseline justify-between gap-3 py-2.5 no-underline">
                        <span className="font-display text-[1.1rem] transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{d.name}</span>
                        <span className="tabular text-[0.88rem] text-ink-mute">{dict.ui.search.placesIn(d.n)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {also.length > 0 && (
              <section aria-labelledby="also">
                <h2 id="also" className="h-sub">{u.alsoTitle}</h2>
                <ul className="mt-4 border-b border-line">
                  {also.map((c) => {
                    const where = siteName(c, locale);
                    return (
                      <li key={c.id} className="border-t border-line py-2.5 text-[0.97rem]">
                        <Link href={`/${locale}/temples/${c.slug}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
                        <span className="text-ink-mute">, {localText(c.district_name_en, c.district_name_local, locale)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </div>

        <p className="measure mt-12 text-[0.9rem] text-ink-mute">{u.vocabNote}</p>
        <ShareRow title={name} url={absoluteUrl(locale, `/deities/${f.slug}`)} dict={dict} className="mt-10" />
        <p className="mt-6"><Link href={`/${locale}/deities`} className="link-quiet font-semibold">{u.back}</Link></p>
      </div>
    </>
  );
}
