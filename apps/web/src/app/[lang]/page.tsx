import Link from "next/link";
import { claimText } from "@/components/Claim";
import { SearchBox } from "@/components/SearchBox";
import { SectionHeading } from "@/components/Section";
import { StatusChip, StatusLegend } from "@/components/StatusChip";
import { CardGrid, TempleCard } from "@/components/TempleCard";
import { ArrowIcon, CaveMark, GroveMark, LampMark, TempleMark } from "@/components/icons";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { collectionKeys, inCollection, type CollectionKey } from "@/lib/collections";
import { getCoverage, getFestivals, getSiteCards, getSiteDetail, getStats } from "@/lib/data";
import { formatNumber, localText, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import type { ClaimRow, ClaimStatus, SiteCard } from "@/lib/types";

const COLLECTION_ICON: Record<CollectionKey, typeof TempleMark> = {
  kavu: GroveMark,
  cave: CaveMark,
  goddess: LampMark,
  shiva: TempleMark,
  vishnu: TempleMark,
};

/** One statement per evidence label from the best-documented record, to show what a record looks like. */
async function getSample(cards: SiteCard[]) {
  const featured = [...cards].sort((a, b) => b.source_count - a.source_count || b.claim_count - a.claim_count)[0];
  if (!featured) return null;
  const detail = await getSiteDetail(featured.slug);
  if (!detail) return null;
  const wanted: ClaimStatus[] = ["multi_source", "traditional_account", "disputed", "single_source"];
  const picked: ClaimRow[] = [];
  for (const status of wanted) {
    const hit = detail.claims.filter((c) => c.status === status).sort((a, b) => a.statement.length - b.statement.length)[0];
    if (hit) picked.push(hit);
    if (picked.length === 3) break;
  }
  return picked.length ? { card: detail.card, claims: picked } : null;
}

function RecordSample({ sample, locale, dict }: { sample: NonNullable<Awaited<ReturnType<typeof getSample>>>; locale: Locale; dict: Dictionary }) {
  const name = siteName(sample.card, locale);
  return (
    <aside aria-label={dict.home.readTitle} className="relative rounded-2xl border border-line bg-surface p-6 shadow-card">
      <p className="eyebrow">{dict.site.claimsTitle}</p>
      <h2 className="mt-1.5 text-[1.35rem]" lang={name.lang}>{name.text}</h2>
      <ul className="mt-4 space-y-4">
        {sample.claims.map((c) => {
          const t = claimText(c, locale);
          return (
            <li key={c.id} className="border-t border-line pt-4 first:border-0 first:pt-0">
              <StatusChip status={c.status} dict={dict} />
              <p className="mt-2 text-[0.98rem] text-ink-soft" lang={t.lang}>{t.text}</p>
              {t.translation?.machine && !t.translation.reviewed && (
                <p className="mt-1 text-[0.78rem] text-ink-mute">{dict.site.machineTranslation}</p>
              )}
            </li>
          );
        })}
      </ul>
      <Link href={`/${locale}/temples/${sample.card.slug}`} className="mt-5 inline-flex items-center gap-1.5 font-semibold text-laterite no-underline hover:text-laterite-deep">
        {dict.common.readMore} <ArrowIcon size={16} />
      </Link>
    </aside>
  );
}

export default async function HomePage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const [cards, stats, coverage, festivals] = await Promise.all([getSiteCards(), getStats(), getCoverage(), getFestivals()]);
  const sample = await getSample(cards);
  const recent = [...cards].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.source_count - a.source_count).slice(0, 6);
  const counts = Object.fromEntries(collectionKeys.map((k) => [k, cards.filter((c) => inCollection(k, c)).length])) as Record<CollectionKey, number>;

  const statItems = [
    { n: stats.sites, label: dict.home.statsSites },
    { n: stats.claims, label: dict.home.statsClaims },
    { n: stats.sources, label: dict.home.statsSources },
    { n: stats.districtsStarted, label: dict.home.statsDistricts },
  ];

  return (
    <>
      {/* Hero: search first. A map is deliberately not the centrepiece. */}
      <section className="border-b border-line">
        <div className="container-page grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14 lg:py-20">
          <div>
            <p className="eyebrow">{dict.home.eyebrow}</p>
            <h1 className="h-hero mt-3">{dict.home.title}</h1>
            <p className="mt-5 max-w-xl text-[1.1rem] text-ink-soft">{dict.home.lead}</p>
            <div className="mt-8 max-w-xl">
              <SearchBox locale={locale} dict={dict} large />
              <p className="mt-3 text-[0.95rem]">
                <Link href={`/${locale}/temples`} className="link-quiet font-medium">{dict.home.browseAll}</Link>
              </p>
            </div>
            <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
              {statItems.map((s) => (
                <div key={s.label} className="border-l-2 border-brass/40 pl-3">
                  <dd className="font-display text-[1.9rem] font-semibold leading-none text-laterite" lang="en">{formatNumber(s.n)}</dd>
                  <dt className="mt-1.5 text-[0.85rem] leading-snug text-ink-mute">{s.label}</dt>
                </div>
              ))}
            </dl>
          </div>
          {sample && <RecordSample sample={sample} locale={locale} dict={dict} />}
        </div>
      </section>

      <section className="container-page py-14" aria-labelledby="ways-in">
        <SectionHeading id="ways-in" title={dict.home.collectionsTitle} lead={dict.home.collectionsLead} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collectionKeys.map((k) => {
            const Icon = COLLECTION_ICON[k];
            return (
              <li key={k}>
                <Link href={`/${locale}/temples?collection=${k}`} className="group flex h-full gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 no-underline shadow-card transition-colors hover:border-line-strong">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brass-soft text-laterite"><Icon size={28} /></span>
                  <span>
                    <span className="block font-display text-[1.15rem] font-semibold group-hover:text-laterite-deep">{dict.collections[k].title}</span>
                    <span className="mt-1 block text-[0.93rem] text-ink-soft">{dict.collections[k].body}</span>
                    <span className="mt-2 block text-[0.82rem] font-semibold text-brass">{dict.collections.count(counts[k])}</span>
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <Link href={`/${locale}/temples`} className="group flex h-full gap-4 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-paper-deep/50 p-5 no-underline transition-colors hover:border-laterite">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-surface text-laterite"><ArrowIcon size={22} /></span>
              <span>
                <span className="block font-display text-[1.15rem] font-semibold group-hover:text-laterite-deep">{dict.collections.all.title}</span>
                <span className="mt-1 block text-[0.93rem] text-ink-soft">{dict.collections.all.body}</span>
                <span className="mt-2 block text-[0.82rem] font-semibold text-brass">{dict.collections.count(cards.length)}</span>
              </span>
            </Link>
          </li>
        </ul>
      </section>

      <section className="border-y border-line bg-paper-deep/40" aria-labelledby="by-district">
        <div className="container-page py-14">
          <SectionHeading
            id="by-district"
            title={dict.home.districtsTitle}
            lead={dict.home.districtsLead}
            action={<Link href={`/${locale}/districts`} className="btn btn-ghost">{dict.districts.coverageTitle}</Link>}
          />
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            {coverage.map((d) => {
              const documented = d.source_supported + d.human_reviewed + d.published;
              return (
                <li key={d.district_slug}>
                  <Link href={`/${locale}/districts/${d.district_slug}`} className="group flex h-full flex-col rounded-xl border border-line bg-surface px-4 py-3.5 no-underline transition-colors hover:border-laterite">
                    <span className="font-display text-[1.08rem] font-semibold group-hover:text-laterite-deep">
                      {localText(d.district_name_en, d.district_name_local, locale)}
                    </span>
                    <span className="mt-1 text-[0.84rem] text-ink-mute">
                      <strong className={documented ? "font-semibold text-grove" : "font-semibold"} lang="en">{documented}</strong> {dict.districts.documented}
                      {" · "}
                      <span lang="en">{d.candidates + d.in_research}</span> {dict.districts.leads}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="container-page py-14" aria-labelledby="recent">
        <SectionHeading
          id="recent"
          title={dict.home.recentTitle}
          lead={dict.home.recentLead}
          action={<Link href={`/${locale}/temples`} className="btn btn-ghost">{dict.home.browseAll}</Link>}
        />
        <CardGrid>
          {recent.map((s) => (<TempleCard key={s.id} site={s} locale={locale} dict={dict} />))}
        </CardGrid>
      </section>

      <section className="border-y border-line bg-surface" aria-labelledby="how-to-read">
        <div className="container-page grid gap-10 py-14 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <SectionHeading id="how-to-read" title={dict.home.readTitle} lead={dict.home.readLead} />
            <Link href={`/${locale}/about`} className="btn btn-ghost">{dict.nav.about}</Link>
          </div>
          <StatusLegend dict={dict} />
        </div>
      </section>

      {festivals.length > 0 && (
        <section className="container-page py-14" aria-labelledby="festivals">
          <SectionHeading
            id="festivals"
            title={dict.home.festivalsTitle}
            lead={dict.home.festivalsLead}
            action={<Link href={`/${locale}/festivals`} className="btn btn-ghost">{dict.home.allFestivals}</Link>}
          />
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {festivals.filter((f) => f.timing_text).slice(0, 6).map((f) => {
              const where = siteName(f.site, locale);
              return (
                <li key={f.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
                  <h3 className="text-[1.12rem]">{localText(f.name_en, f.name_local, locale)}</h3>
                  <p className="mt-1.5 text-[0.93rem] text-ink-soft" lang="en">{f.timing_text}</p>
                  <p className="mt-3 text-[0.9rem]">
                    <span className="text-ink-mute">{dict.festivals.at} </span>
                    <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-medium" lang={where.lang}>{where.text}</Link>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="container-page pb-4">
        <div className="grid items-center gap-6 rounded-2xl bg-laterite px-7 py-9 text-white md:grid-cols-[1fr_auto] md:px-10">
          <div>
            <h2 className="text-[1.6rem] text-white">{dict.home.contributeTitle}</h2>
            <p className="mt-2 max-w-2xl text-white/85">{dict.home.contributeLead}</p>
          </div>
          <Link href={`/${locale}/contribute`} className="btn bg-white text-laterite-deep hover:bg-brass-soft">{dict.home.contributeButton}</Link>
        </div>
        <p className="mt-8 max-w-3xl text-[0.93rem] text-ink-mute">{dict.home.coverageNote}</p>
      </section>
    </>
  );
}
