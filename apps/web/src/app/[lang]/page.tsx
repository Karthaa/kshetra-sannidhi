import { Coffee, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { claimText } from "@/components/Claim";
import { CreatorCard } from "@/components/CreatorCard";
import { MonthStrip } from "@/components/MonthStrip";
import { Photo, PhotoCredit, hasPhoto } from "@/components/Photo";
import { PhotoPlaceholder, RecordRow } from "@/components/RecordCard";
import { SearchCombobox } from "@/components/SearchCombobox";
import { MoreLink, SectionHeading } from "@/components/Section";
import { StatusChip, StatusLegend } from "@/components/StatusChip";
import { CaveMark, GroveMark, LampMark, TempleMark } from "@/components/icons";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { collectionKeys, inCollection, type CollectionKey } from "@/lib/collections";
import { approximateMalayalamMonth, getClaimsByType, getCoverage, getDeityFacets, getFestivals, getSiteCards, getSiteConfig, getSiteDetail, getStats } from "@/lib/data";
import { ML_MONTHS, localText, otherName, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import { searchStrings } from "@/lib/nav";
import type { ClaimListing, ClaimRow, ClaimStatus, SiteCard } from "@/lib/types";

const COLLECTION_ICON: Record<CollectionKey, typeof TempleMark> = {
  kavu: GroveMark,
  cave: CaveMark,
  goddess: LampMark,
  shiva: TempleMark,
  vishnu: TempleMark,
};
// Deity groupings sit with the deities; kinds of place sit with sacred heritage.
const DEITY_GROUPS: CollectionKey[] = ["goddess", "shiva", "vishnu"];
const HERITAGE_GROUPS: CollectionKey[] = ["kavu", "cave"];

/** Records ordered by how much evidence stands behind them. Ties fall back to the address so the order is stable. */
function byEvidence(cards: SiteCard[]): SiteCard[] {
  return [...cards].sort((a, b) => b.source_count - a.source_count || b.claim_count - a.claim_count || a.slug.localeCompare(b.slug));
}

/** One statement per evidence label from a record, to show what a record looks like. */
async function getSample(card: SiteCard | undefined) {
  if (!card) return null;
  const detail = await getSiteDetail(card.slug);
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

/** Up to three recorded traditions from different places, of a length that reads well on the page. */
function pickStories(legends: ClaimListing[]): ClaimListing[] {
  const seen = new Set<string>();
  const out: ClaimListing[] = [];
  const fit = legends
    .filter((c) => c.status === "traditional_account" && c.statement.length >= 140 && c.statement.length <= 420)
    .sort((a, b) => b.statement.length - a.statement.length || a.id.localeCompare(b.id));
  for (const c of fit) {
    if (seen.has(c.site.slug)) continue;
    seen.add(c.site.slug);
    out.push(c);
    if (out.length === 3) break;
  }
  return out;
}

function RecordSample({ sample, locale, dict }: { sample: NonNullable<Awaited<ReturnType<typeof getSample>>>; locale: Locale; dict: Dictionary }) {
  const name = siteName(sample.card, locale);
  return (
    <aside aria-label={dict.ui.home.exampleFrom} className="rounded-[var(--radius-panel)] border border-line bg-surface p-6 shadow-card md:p-7">
      <p className="kicker">{dict.ui.home.exampleFrom}</p>
      <p className="mt-1 font-display text-[1.35rem] leading-snug" lang={name.lang}>{name.text}</p>
      <ul className="mt-5">
        {sample.claims.map((c) => {
          const t = claimText(c, locale);
          return (
            <li key={c.id} className="border-t border-line py-4 last:pb-0">
              <StatusChip status={c.status} claimType={c.claim_type} dict={dict} />
              <p className="mt-2 text-[0.98rem] text-ink-soft" lang={t.lang}>{t.text}</p>
              {t.translation?.machine && !t.translation.reviewed && (
                <p className="mt-1 text-[0.8rem] text-ink-mute">{dict.site.machineTranslation}</p>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-5 border-t border-line pt-3">
        <MoreLink href={`/${locale}/temples/${sample.card.slug}`}>{dict.ui.home.openRecord}</MoreLink>
      </div>
    </aside>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const title = `${dict.brand.name}: ${dict.brand.tagline}`;
  // The home page keeps the full name and tagline as its title, without the "| name" suffix other pages get.
  return { ...pageMeta(locale, "", { title, description: dict.home.lead }), title: { absolute: title } };
}

export default async function HomePage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui;
  const [cards, stats, coverage, festivals, deities, legends, monthKey, config] = await Promise.all([
    getSiteCards(), getStats(), getCoverage(), getFestivals(), getDeityFacets(), getClaimsByType(["legend"]), approximateMalayalamMonth(), getSiteConfig(),
  ]);
  const ranked = byEvidence(cards);
  // Only a photograph an editor has listed as fit to open the page is used here. Without one, a real record is shown instead.
  const heroSite = config.heroSites.map((slug) => cards.find((c) => c.slug === slug)).find((c) => c && hasPhoto(c));
  const featured = ranked[0];
  const runners = ranked.slice(1, 6);
  const sample = await getSample(featured);
  const heritage = ranked.filter((c) => inCollection("kavu", c) || inCollection("cave", c));
  const stories = pickStories(legends);
  const counts = Object.fromEntries(collectionKeys.map((k) => [k, cards.filter((c) => inCollection(k, c)).length])) as Record<CollectionKey, number>;

  const monthCounts = new Map<string, number>();
  const inCurrentMonth = [];
  for (const f of festivals) {
    const key = f.month;
    if (!key) continue;
    monthCounts.set(key, (monthCounts.get(key) ?? 0) + 1);
    if (key === monthKey) inCurrentMonth.push(f);
  }
  const month = ML_MONTHS.find((m) => m.key === monthKey);
  const monthName = month ? (locale === "ml" ? month.ml : month.en) : "";

  return (
    <>
      {/* Opening: the question first, one real photograph beside it. A map is deliberately not the centrepiece. */}
      <section className="border-b border-line">
        <div className="container-page grid items-center gap-x-14 gap-y-10 py-10 md:py-14 lg:grid-cols-[1.08fr_0.92fr] lg:py-16">
          <div>
            <h1 className="h-hero max-w-[17ch]">{dict.home.title}</h1>
            <p className="mt-5 max-w-[34rem] text-[1.1rem] text-ink-soft">{dict.home.lead}</p>
            <div className="mt-8 max-w-[36rem]">
              <SearchCombobox locale={locale} t={searchStrings(dict)} size="lg" />
              <p className="mt-2.5 text-[0.88rem] text-ink-mute">{u.search.hint}</p>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-1">
              <li><MoreLink href={`/${locale}/temples`}>{dict.home.browseAll}</MoreLink></li>
              <li><MoreLink href={`/${locale}/districts`}>{u.home.quickDistricts}</MoreLink></li>
              <li><MoreLink href={`/${locale}/about/methodology`}>{u.home.quickMethod}</MoreLink></li>
            </ul>
          </div>

          {heroSite && hasPhoto(heroSite) ? (
            <figure className="relative overflow-hidden rounded-[var(--radius-panel)] bg-sunken shadow-float">
              <div className="photo-settle aspect-[4/3] lg:aspect-[5/6] xl:aspect-[1/1]">
                <Photo site={heroSite} alt={siteName(heroSite, locale).text} sizes="(min-width: 1024px) 560px, 100vw" eager />
              </div>
              <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
                <Link href={`/${locale}/temples/${heroSite.slug}`} className="glass-dark max-w-full rounded-lg px-3.5 py-2.5 no-underline transition-colors duration-[var(--duration-fast)] hover:bg-brand-deep">
                  <span className="block font-display text-[1.08rem] leading-snug" lang={siteName(heroSite, locale).lang}>{siteName(heroSite, locale).text}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[0.84rem]">
                    <MapPin size={13} aria-hidden="true" />
                    {[localText(heroSite.locality, heroSite.locality_local, locale), localText(heroSite.district_name_en, heroSite.district_name_local, locale)].filter(Boolean).join(", ")}
                  </span>
                </Link>
                <PhotoCredit site={heroSite} label={u.card.photoBy} />
              </figcaption>
            </figure>
          ) : (
            sample && <RecordSample sample={sample} locale={locale} dict={dict} />
          )}
        </div>
      </section>

      {/* 2. Districts: an index in the order the coast runs, not a wall of cards. */}
      <section className="container-page py-16 md:py-20" aria-labelledby="by-district">
        <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[0.75fr_1.65fr]">
          <div>
            <h2 id="by-district" className="h-section">{u.home.districtsTitle}</h2>
            <p className="mt-2.5 text-ink-soft">{u.home.districtsLead}</p>
            <div className="mt-4"><MoreLink href={`/${locale}/districts`}>{u.home.districtsAll}</MoreLink></div>
          </div>
          <ol className="grid gap-x-10 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-7">
            {coverage.map((d, i) => {
              const documented = d.source_supported + d.human_reviewed + d.published;
              const leads = d.candidates + d.in_research;
              return (
                <li key={d.district_slug} className="border-t border-line">
                  <Link href={`/${locale}/districts/${d.district_slug}`} className="group flex min-h-[3.6rem] items-center gap-3 py-2.5 no-underline">
                    <span className="tabular w-5 shrink-0 text-[0.8rem] text-ink-mute" lang="en" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5">
                      <span className="font-display text-[1.14rem] transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{localText(d.district_name_en, d.district_name_local, locale)}</span>
                      {locale === "en" && d.district_name_local.ml && <span className="text-[0.9rem] text-ink-mute" lang="ml">{d.district_name_local.ml}</span>}
                      {locale === "ml" && <span className="text-[0.9rem] text-ink-mute" lang="en">{d.district_name_en}</span>}
                    </span>
                    <span className="tabular shrink-0 text-right text-[0.86rem] leading-snug text-ink-mute">
                      <span className="block"><strong className={documented ? "font-semibold text-ink" : "font-semibold"} lang="en">{documented}</strong> {dict.districts.documented}</span>
                      <span className="block text-[0.8rem]"><span lang="en">{leads}</span> {dict.districts.leads}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* 3. Deities as a bilingual word index. */}
      <section className="border-y border-line bg-sunken/55" aria-labelledby="by-deity">
        <div className="container-page grid gap-x-14 gap-y-8 py-16 md:py-20 lg:grid-cols-[0.75fr_1.65fr]">
          <div>
            <h2 id="by-deity" className="h-section">{u.home.deitiesTitle}</h2>
            <p className="mt-2.5 text-ink-soft">{u.home.deitiesLead}</p>
            <div className="mt-4"><MoreLink href={`/${locale}/deities`}>{u.home.deitiesAll}</MoreLink></div>
          </div>
          <div>
            <ul className="flex flex-wrap gap-x-7 gap-y-1.5">
              {/* Deities with more than one recorded place; the rest are a click away under "All deities". */}
              {deities.filter((d) => d.site_count > 1).map((d) => {
                const primary = localText(d.name_en, d.name_local, locale);
                const secondary = locale === "ml" ? (d.name_local.ml ? d.name_en : null) : d.name_local.ml;
                return (
                  <li key={d.slug}>
                    <Link href={`/${locale}/deities/${d.slug}`} className="group inline-flex min-h-11 items-baseline gap-2 no-underline">
                      <span className="font-display text-[1.32rem] underline decoration-transparent decoration-2 underline-offset-[5px] transition-colors duration-[var(--duration-fast)] group-hover:text-brand group-hover:decoration-accent-bright">{primary}</span>
                      {secondary && <span className="text-[0.95rem] text-ink-mute" lang={locale === "ml" ? "en" : "ml"}>{secondary}</span>}
                      {/* The number is shown; a screen reader hears "16 places". */}
                      <span className="tabular text-[0.8rem] font-semibold text-ink-soft" aria-hidden="true">{d.site_count}</span>
                      <span className="sr-only">{u.search.placesIn(d.site_count)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <ul className="mt-7 grid gap-x-8 border-t border-line-strong/60 sm:grid-cols-3">
              {DEITY_GROUPS.map((k) => (
                <li key={k} className="border-b border-line-strong/60 sm:border-b-0">
                  <Link href={`/${locale}/temples?collection=${k}`} className="group flex min-h-12 items-center justify-between gap-3 py-3 no-underline">
                    <span className="font-semibold transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{dict.collections[k].title}</span>
                    <span className="tabular shrink-0 text-[0.9rem] font-semibold text-ink-soft" lang="en">{counts[k]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. Featured temples: the best-evidenced record in full, five as a list. */}
      {featured && (
        <section className="container-page py-16 md:py-20" aria-labelledby="featured">
          <SectionHeading id="featured" title={u.home.featuredTitle} lead={u.home.featuredLead} action={<MoreLink href={`/${locale}/temples?sort=sources`}>{u.home.featuredAll}</MoreLink>} />
          <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[1.15fr_1fr]">
            <article className="group relative">
              <div className={`relative overflow-hidden rounded-[var(--radius-panel)] border border-line bg-sunken ${hasPhoto(featured) ? "aspect-[16/10]" : "aspect-[16/6]"}`}>
                {hasPhoto(featured) ? (
                  <>
                    <Photo site={featured} alt="" sizes="(min-width: 1024px) 640px, 100vw" className="transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out-soft)] group-hover:scale-[1.02]" />
                    <PhotoCredit site={featured} label={u.card.photoBy} className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-1.5rem)]" />
                  </>
                ) : (
                  <PhotoPlaceholder site={featured} dict={dict} />
                )}
              </div>
              <p className="kicker mt-5">{dict.siteTypes[featured.site_type]}</p>
              <h3 className="mt-1 text-[1.75rem] leading-tight" lang={siteName(featured, locale).lang}>
                <Link href={`/${locale}/temples/${featured.slug}`} className="no-underline after:absolute after:inset-0 group-hover:text-brand">{siteName(featured, locale).text}</Link>
              </h3>
              {otherName(featured, locale) && <p className="mt-1 font-display text-[1.15rem] text-ink-soft" lang={otherName(featured, locale)!.lang}>{otherName(featured, locale)!.text}</p>}
              <p className="mt-3 flex items-start gap-1.5 text-ink-soft">
                <MapPin size={16} aria-hidden="true" className="mt-[0.3rem] shrink-0 text-accent" />
                {[localText(featured.locality, featured.locality_local, locale), localText(featured.district_name_en, featured.district_name_local, locale)].filter(Boolean).join(", ")}
              </p>
              {(locale === "ml" ? featured.summary_ml ?? featured.summary_en : featured.summary_en) && (
                <p className="measure mt-3 line-clamp-4 text-ink-soft" lang={locale === "ml" && featured.summary_ml ? "ml" : "en"}>
                  {locale === "ml" ? featured.summary_ml ?? featured.summary_en : featured.summary_en}
                </p>
              )}
              <p className="tabular mt-3 text-[0.9rem] font-semibold text-ink-mute">{u.home.featuredWhy(featured.source_count, featured.claim_count)}</p>
            </article>

            <ul className="self-start border-y border-line">
              {runners.map((s) => (
                <li key={s.id} className="border-t border-line first:border-t-0">
                  <RecordRow site={s} locale={locale} dict={dict} trailing={<span className="tabular">{dict.card.sources(s.source_count)}</span>} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 5. Festivals and observances on the Malayalam calendar. */}
      {festivals.length > 0 && (
        <section className="border-y border-line bg-surface" aria-labelledby="festivals">
          <div className="container-page py-16 md:py-20">
            <SectionHeading id="festivals" title={dict.home.festivalsTitle} lead={dict.home.festivalsLead} action={<MoreLink href={`/${locale}/festivals`}>{dict.home.allFestivals}</MoreLink>} />
            <MonthStrip counts={monthCounts} current={monthKey} locale={locale} dict={dict} hrefBase={`/${locale}/festivals`} />
            <p className="mt-3 text-[0.86rem] text-ink-mute">{u.home.monthNote}</p>
            <div className="mt-9">
              <h3 className="h-sub">{u.home.inMonth(monthName)}</h3>
              {inCurrentMonth.length > 0 ? (
                <ul className="mt-3 grid gap-x-12 md:grid-cols-2">
                  {inCurrentMonth.slice(0, 6).map((f) => {
                    const where = siteName(f.site, locale);
                    return (
                      <li key={f.id} className="border-t border-line py-3.5">
                        <p className="font-display text-[1.1rem] leading-snug"><Link href={`/${locale}/festivals/${f.slug}`} className="link-quiet">{localText(f.name_en, f.name_local, locale)}</Link></p>
                        {f.timing_text && <p className="mt-0.5 text-[0.93rem] text-ink-soft" lang="en">{f.timing_text}</p>}
                        <p className="mt-1 text-[0.92rem]">
                          <span className="text-ink-mute">{dict.festivals.at} </span>
                          <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
                          <span className="text-ink-mute">, {localText(f.site.district_name_en, f.site.district_name_local, locale)}</span>
                        </p>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-ink-mute">{u.home.nothingThisMonth}</p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 6. Sacred heritage: kavus, groves and rock-cut shrines. */}
      {heritage.length > 0 && (
        <section className="container-page py-16 md:py-20" aria-labelledby="heritage">
          <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[0.75fr_1.65fr]">
            <div>
              <h2 id="heritage" className="h-section">{u.heritage.title}</h2>
              <p className="mt-2.5 text-ink-soft">{u.heritage.lead}</p>
              <div className="mt-4"><MoreLink href={`/${locale}/heritage`}>{u.home.heritageAll}</MoreLink></div>
              <ul className="mt-7 border-b border-line">
                {HERITAGE_GROUPS.map((k) => {
                  const Icon = COLLECTION_ICON[k];
                  return (
                    <li key={k} className="border-t border-line">
                      <Link href={`/${locale}/temples?collection=${k}`} className="group flex items-center gap-4 py-3.5 no-underline">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon size={25} /></span>
                        <span className="min-w-0 flex-1 font-semibold transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{dict.collections[k].title}</span>
                        <span className="tabular shrink-0 text-[0.9rem] font-semibold text-ink-soft" lang="en">{counts[k]}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
            <ul className="self-start border-y border-line">
              {heritage.slice(0, 5).map((s) => (
                <li key={s.id} className="border-t border-line first:border-t-0">
                  <RecordRow site={s} locale={locale} dict={dict} trailing={<span>{dict.siteTypes[s.site_type]}</span>} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 7. Stories and knowledge: recorded traditions, then how to read the labels. */}
      <section className="border-y border-line bg-surface" aria-labelledby="stories">
        <div className="container-page py-16 md:py-20">
          <SectionHeading id="stories" title={u.home.storiesTitle} lead={u.home.storiesLead} action={<MoreLink href={`/${locale}/stories`}>{u.home.storiesAll}</MoreLink>} />
          <ul className="grid gap-x-12 gap-y-10 lg:grid-cols-3">
            {stories.map((c) => {
              const where = siteName(c.site, locale);
              const translated = locale === "ml" && c.statement_ml;
              return (
                <li key={c.id} className="border-t-2 border-accent-bright/70 pt-5">
                  <StatusChip status={c.status} claimType={c.claim_type} dict={dict} />
                  <p className="prose-read mt-3" lang={translated ? "ml" : "en"}>{translated ? c.statement_ml : c.statement}</p>
                  {translated && <p className="mt-1.5 text-[0.8rem] text-ink-mute">{dict.site.machineTranslation}</p>}
                  <p className="mt-4 text-[0.93rem]">
                    <Link href={`/${locale}/temples/${c.site.slug}#claim-${c.id.slice(0, 8)}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
                    <span className="text-ink-mute">, {localText(c.site.district_name_en, c.site.district_name_local, locale)}</span>
                  </p>
                </li>
              );
            })}
          </ul>
          <div className="mt-14 grid gap-x-14 gap-y-6 border-t border-line pt-10 lg:grid-cols-[0.75fr_1.65fr]">
            <div>
              <h3 className="h-sub">{dict.home.readTitle}</h3>
              <p className="mt-2.5 text-ink-soft">{dict.home.readLead}</p>
              <div className="mt-3"><MoreLink href={`/${locale}/about/methodology`}>{u.about.readMethod}</MoreLink></div>
            </div>
            <StatusLegend dict={dict} />
          </div>
        </div>
      </section>


      {/* The founder, with a way to support the work. Never in the hero. */}
      <section className="container-page pt-16 md:pt-20" aria-labelledby="founder">
        <div className="grid items-center gap-x-12 gap-y-7 border-y border-line py-10 md:grid-cols-[1.1fr_1fr] md:py-12">
          <div>
            <h2 id="founder" className="h-sub text-accent">{dict.ui.support.founderHeading}</h2>
            <div className="mt-4"><CreatorCard dict={dict} large /></div>
          </div>
          <div>
            <p className="measure text-ink-soft">{dict.ui.support.founderLead}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href={`/${locale}/support`} className="btn btn-primary gap-2"><Coffee size={18} aria-hidden="true" />{dict.ui.support.footerLink}</Link>
              <Link href={`/${locale}/project`} className="btn btn-secondary">{dict.ui.support.founderProject}</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Contribution invitation: the one green band on the page. */}
      <section className="container-page pt-16 md:pt-20" aria-labelledby="contribute-invite">
        <div className="grid items-center gap-x-10 gap-y-6 rounded-[var(--radius-panel)] bg-brand px-7 py-10 text-inverse md:grid-cols-[1fr_auto] md:px-12 md:py-12">
          <div>
            <h2 id="contribute-invite" className="h-section text-white">{dict.home.contributeTitle}</h2>
            <p className="mt-2.5 max-w-2xl text-inverse-mute">{dict.home.contributeLead}</p>
          </div>
          <Link href={`/${locale}/contribute`} className="btn btn-on-dark">{dict.home.contributeButton}</Link>
        </div>
        <p className="measure mt-8 text-[0.93rem] text-ink-mute">{u.home.holdsToday(stats.sites, stats.districtsStarted, stats.claims, stats.sources)} {dict.home.coverageNote}</p>
      </section>
    </>
  );
}
