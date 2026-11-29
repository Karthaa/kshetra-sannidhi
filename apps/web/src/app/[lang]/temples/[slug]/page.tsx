import { ArrowRight, Camera, ExternalLink, Info, MapPin, Navigation, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClaimItem } from "@/components/Claim";
import { Photo, PhotoCredit, hasPhoto } from "@/components/Photo";
import { RecordRow } from "@/components/RecordCard";
import { Breadcrumbs } from "@/components/Section";
import { SectionNav, type SectionLink } from "@/components/SectionNav";
import { ShareBar } from "@/components/ShareBar";
import { ExploreFurther } from "@/components/ExploreFurther";
import { EVIDENCE_LABELS, EvidenceChip, evidenceLabel, type EvidenceLabel } from "@/components/StatusChip";
import { TypeMark } from "@/components/icons";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { getFestivals, getSiteCards, getSiteDetail } from "@/lib/data";
import { formatDate, localText, osmLink, otherName, safeHttpUrl, siteName } from "@/lib/format";
import { directionsLink, distanceKm, roundKm } from "@/lib/geo";
import { getLocale } from "@/lib/locale";
import { absoluteUrl, pageMeta } from "@/lib/meta";
import type { ClaimRow, ClaimType, SiteCard, SiteDetail, SourceRow } from "@/lib/types";

type SectionKey = "history" | "architecture" | "deities" | "festivals" | "traditions" | "administration" | "other" | "visiting" | "location";

// The reading order of a record. History and tradition are separate sections on purpose:
// a legend is never listed under history.
const SECTIONS: { key: SectionKey; types: ClaimType[] }[] = [
  { key: "history", types: ["founding", "history", "inscription", "heritage_status"] },
  { key: "architecture", types: ["architecture"] },
  { key: "deities", types: ["deity"] },
  { key: "festivals", types: ["festival", "ritual", "offering"] },
  { key: "traditions", types: ["legend", "tradition"] },
  { key: "administration", types: ["administration"] },
  { key: "other", types: ["other"] },
  { key: "visiting", types: ["visitor_info"] },
  { key: "location", types: ["location"] },
];

export async function generateStaticParams() {
  const cards = await getSiteCards();
  // Cache Components needs at least one value to build the page shell.
  return cards.length ? cards.map((c) => ({ slug: c.slug })) : [{ slug: "not-documented" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/temples/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const detail = await getSiteDetail(slug);
  if (!detail) return { title: dict.site.notFoundTitle };
  const name = siteName(detail.card, locale).text;
  const place = [detail.card.locality, localText(detail.card.district_name_en, detail.card.district_name_local, locale)].filter(Boolean).join(", ");
  const summary = (locale === "ml" && detail.card.summary_ml) || detail.card.summary_en;
  return pageMeta(locale, `/temples/${slug}`, { title: `${name}, ${place}`, description: summary?.slice(0, 200) ?? undefined });
}

type SourceRef = Pick<SourceRow, "id" | "code" | "title" | "publisher" | "url" | "reliability" | "category">;

function sourcesOf(claims: ClaimRow[]): SourceRef[] {
  const seen = new Map<string, SourceRef>();
  for (const c of claims) for (const e of c.claim_evidence) if (e.sources && !seen.has(e.sources.id)) seen.set(e.sources.id, e.sources);
  return [...seen.values()].sort((a, b) => a.code.localeCompare(b.code));
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-3 border-t border-line py-2.5">
      <dt className="text-[0.86rem] font-semibold text-ink-mute">{label}</dt>
      <dd className="min-w-0 text-[0.96rem] text-ink">{children}</dd>
    </div>
  );
}

function AsideBlock({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="font-sans text-[0.95rem] font-semibold tracking-normal text-ink">{title}</h2>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function QuickFacts({ detail, locale, dict }: { detail: SiteDetail; locale: Locale; dict: Dictionary }) {
  const { card } = detail;
  const presiding = detail.deities.filter((d) => d.role === "presiding");
  const others = detail.deities.filter((d) => d.role === "subsidiary");
  const label = (d: SiteDetail["deities"][number]) => {
    const canonical = d.deities ? localText(d.deities.name_en, d.deities.name_local, locale) : "";
    const local = localText(d.local_name, d.local_name_local, locale);
    if (canonical && local && local.toLowerCase() !== canonical.toLowerCase()) return `${canonical} (${local})`;
    return canonical || local;
  };
  const org = card.managing_org_name_en ? localText(card.managing_org_name_en, card.managing_org_name_local, locale) : null;
  const missing = <span className="text-ink-mute">{dict.site.unknown}</span>;
  return (
    <AsideBlock id="facts" title={dict.site.quickFacts}>
      <dl className="border-b border-line">
        <Fact label={dict.site.type}>{dict.siteTypes[card.site_type]}</Fact>
        <Fact label={dict.site.presidingDeity}>
          {presiding.length
            ? presiding.map((d, i) => (
                <span key={`${d.deities?.slug}-${i}`}>
                  {i > 0 && ", "}
                  {d.deities ? <Link href={`/${locale}/deities/${d.deities.slug}`} className="link-quiet">{label(d)}</Link> : label(d)}
                </span>
              ))
            : missing}
        </Fact>
        {others.length > 0 && <Fact label={dict.site.otherDeities}>{others.map(label).join(", ")}</Fact>}
        <Fact label={dict.site.managedBy}>{org ?? missing}</Fact>
        <Fact label={dict.site.district}>
          <Link href={`/${locale}/districts/${card.district_slug}`} className="link-quiet">{localText(card.district_name_en, card.district_name_local, locale)}</Link>
        </Fact>
        {card.locality && <Fact label={dict.site.locality}>{localText(card.locality, card.locality_local, locale)}</Fact>}
      </dl>
    </AsideBlock>
  );
}

function nearest(card: SiteCard, all: SiteCard[]): { site: SiteCard; km: number }[] {
  if (card.lat == null || card.lng == null) return [];
  const here = { lat: card.lat, lng: card.lng };
  return all
    .filter((c) => c.id !== card.id && c.lat != null && c.lng != null)
    .map((c) => ({ site: c, km: distanceKm(here, { lat: c.lat as number, lng: c.lng as number }) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 4);
}

export default async function TemplePage({ params }: PageProps<"/[lang]/temples/[slug]">) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const u = dict.ui.record;
  const [detail, allCards, allFestivals] = await Promise.all([getSiteDetail(slug), getSiteCards(), getFestivals()]);
  const festivalSlugs = new Map(allFestivals.map((f) => [f.id, f.slug]));
  if (!detail) notFound();

  const { card, claims } = detail;
  const name = siteName(card, locale);
  const other = otherName(card, locale);
  const district = localText(card.district_name_en, card.district_name_local, locale);
  const place = [localText(card.locality, card.locality_local, locale), district].filter(Boolean).join(", ");
  const shownNames = new Set([name.text, other?.text].filter(Boolean));
  const alternates = detail.names.filter((n) => !shownNames.has(n.name));
  const summary = locale === "ml" && card.summary_ml ? { text: card.summary_ml, lang: "ml", note: dict.site.summaryNoteMt } : card.summary_en ? { text: card.summary_en, lang: "en", note: dict.site.summaryNote } : null;
  const sources = sourcesOf(claims);
  const photo = hasPhoto(card);
  const reviewed = card.status === "human_reviewed" || card.status === "published";
  const nearby = nearest(card, allCards);
  const presidingSlug = detail.deities.find((d) => d.role === "presiding")?.deities?.slug;

  const deityLabel = (d: SiteDetail["deities"][number]) => {
    const canonical = d.deities ? localText(d.deities.name_en, d.deities.name_local, locale) : "";
    const local = localText(d.local_name, d.local_name_local, locale);
    if (canonical && local && local.toLowerCase() !== canonical.toLowerCase()) return `${canonical} (${local})`;
    return canonical || local;
  };

  const sectionTitle: Record<SectionKey, string> = {
    history: u.historyHeading, architecture: u.architecture, deities: u.deities, festivals: u.festivalsRituals, traditions: u.traditions,
    administration: u.administration, other: u.other, visiting: u.visiting, location: u.location,
  };
  const navTitle: Partial<Record<SectionKey, string>> = { history: u.history };
  const sectionLead: Partial<Record<SectionKey, string>> = {
    history: u.historyLead, deities: u.deitiesLead, festivals: u.festivalsLead, traditions: u.traditionLead, visiting: u.visitingLead, location: u.locationLead,
  };

  const sections = SECTIONS.map((s) => ({
    ...s,
    groups: s.types.map((type) => ({ type, items: claims.filter((c) => c.claim_type === type) })).filter((g) => g.items.length > 0),
  })).filter(
    (s) =>
      s.groups.length > 0 ||
      (s.key === "festivals" && detail.festivals.length > 0) ||
      (s.key === "deities" && detail.deities.length > 0) ||
      // Visitor information and location always appear, and say so plainly when nothing is confirmed.
      s.key === "visiting" ||
      s.key === "location",
  );

  const toc: SectionLink[] = [
    ...(summary ? [{ id: "overview", label: u.overview }] : []),
    ...sections.map((s) => ({ id: s.key, label: navTitle[s.key] ?? sectionTitle[s.key] })),
    ...(nearby.length ? [{ id: "nearby", label: u.nearby }] : []),
    ...(detail.resources.length ? [{ id: "explore", label: u.explore }] : []),
    ...(sources.length ? [{ id: "sources", label: u.sources }] : []),
  ];

  // The evidence state of the page as a whole: how many statements carry each label.
  const labelCounts = new Map<EvidenceLabel, number>();
  for (const c of claims) {
    const l = evidenceLabel(c.status);
    if (l) labelCounts.set(l, (labelCounts.get(l) ?? 0) + 1);
  }

  const h2 = "h-section scroll-mt-36";
  const correctHref = `/${locale}/contribute?site=${card.slug}`;

  return (
    <article>
      <header className="border-b border-line">
        <div className="container-page pb-9 pt-7 md:pb-11 md:pt-9">
          <Breadcrumbs
            label={dict.ui.common.breadcrumb}
            items={[
              { href: `/${locale}`, label: dict.site.breadcrumbHome },
              { href: `/${locale}/temples`, label: dict.nav.temples },
              { href: `/${locale}/districts/${card.district_slug}`, label: district },
            ]}
          />

          {/* 1. Editorial photograph, only when a licensed one is held. */}
          {photo && (
            <figure className="mt-6">
              <div className="photo-settle relative aspect-[4/3] overflow-hidden rounded-[var(--radius-panel)] border border-line bg-sunken shadow-card sm:aspect-[16/9] lg:aspect-[21/9]">
                {/* The description is held in English only, so it is marked as English on a Malayalam page. */}
                <Photo
                  site={card}
                  alt={detail.photo?.alt_text ?? `${u.photoCredit}: ${name.text}`}
                  altLang={detail.photo?.alt_text ? "en" : undefined}
                  sizes="(min-width: 1280px) 1200px, 100vw"
                  eager
                />
                <PhotoCredit site={card} label={dict.ui.card.photoBy} className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)]" />
              </div>
              <figcaption className="mt-2.5 text-[0.84rem] text-ink-mute">
                <span lang="en">
                  {u.photoCredit}: {card.image_author}.{" "}
                  {u.photoLicence}:{" "}
                  {safeHttpUrl(card.image_licence_url) ? (
                    <a href={safeHttpUrl(card.image_licence_url)!} target="_blank" rel="noopener noreferrer license" className="link-quiet">{card.image_licence}</a>
                  ) : (
                    card.image_licence
                  )}
                  .{" "}
                </span>
                {safeHttpUrl(card.image_source_page_url) && (
                  <a href={safeHttpUrl(card.image_source_page_url)!} target="_blank" rel="noopener noreferrer" className="link-quiet">
                    {u.photoSource}
                    <span className="sr-only"> ({dict.common.external})</span>
                  </a>
                )}
                {detail.photo?.moderation !== "approved" && <span className="mt-1 block">{u.photoUnreviewed}</span>}
              </figcaption>
            </figure>
          )}

          <div className="mt-7 grid gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
            <div className="min-w-0">
              {/* 2. Both names, with equal standing. */}
              <p className="kicker">{dict.siteTypes[card.site_type]}</p>
              <h1 className="h-page mt-1.5" lang={name.lang}>{name.text}</h1>
              {other && <p className="mt-2 font-display text-[1.4rem] leading-snug text-ink-soft md:text-[1.6rem]" lang={other.lang}>{other.text}</p>}
              <p className="mt-4 flex items-start gap-1.5 text-[1.03rem] text-ink-soft">
                <MapPin size={18} aria-hidden="true" className="mt-[0.3rem] shrink-0 text-accent" />
                <span>{place}</span>
              </p>

              {/* 4. Evidence status of the record, then of its statements. */}
              <section aria-labelledby="evidence-state" className="mt-6 border-t border-line pt-5">
                <h2 id="evidence-state" className="font-sans text-[0.95rem] font-semibold tracking-normal text-ink">{u.evidenceSummary}</h2>
                <p className={`mt-2.5 inline-flex items-start gap-2 rounded-md px-2.5 py-1.5 text-[0.88rem] font-semibold ${reviewed ? "bg-st-verified-bg text-st-verified" : "bg-accent-soft text-ink"}`}>
                  <Info size={16} aria-hidden="true" className="mt-[0.15rem] shrink-0" />
                  {dict.recordStatus[card.status]}
                </p>
                {claims.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    {EVIDENCE_LABELS.filter((l) => l === "verified" || labelCounts.has(l)).map((l) => (
                      <li key={l} className="inline-flex items-center gap-2">
                        <EvidenceChip label={l} dict={dict} />
                        <span className="tabular text-[0.92rem] font-semibold text-ink-soft" lang="en">{labelCounts.get(l) ?? 0}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-[0.9rem]"><Link href={`/${locale}/about/methodology`} className="link-quiet font-semibold">{dict.ui.about.readMethod}</Link></p>
              </section>

              {!photo && (
                <aside className="mt-6 flex items-start gap-4 rounded-[var(--radius-panel)] border border-dashed border-line-strong bg-sunken/50 p-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-surface text-line-strong"><TypeMark type={card.site_type} size={28} strokeWidth={1.6} /></span>
                  <div className="min-w-0">
                    <p className="font-semibold">{u.photoMissingTitle}</p>
                    <p className="mt-1 text-[0.92rem] text-ink-soft">{u.photoMissingBody}</p>
                    <Link href={`${correctHref}&topic=image`} className="link-quiet mt-2 inline-flex min-h-8 items-center text-[0.92rem] font-semibold">{u.photoOffer}</Link>
                  </div>
                </aside>
              )}
            </div>

            {/* 3. Structured facts. */}
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card">
              <QuickFacts detail={detail} locale={locale} dict={dict} />
              {alternates.length > 0 && (
                <div className="mt-6">
                  <AsideBlock id="names" title={dict.site.alsoKnown}>
                    <ul className="border-y border-line text-[0.96rem]">
                      {alternates.map((n) => (
                        <li key={`${n.language_code}-${n.name}`} className="border-t border-line py-2 first:border-t-0">
                          <span lang={n.language_code}>{n.name}</span>
                          {n.as_found_in_source && <span className="text-[0.82rem] text-ink-mute"> ({dict.site.asFound})</span>}
                        </li>
                      ))}
                    </ul>
                  </AsideBlock>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 5. Sticky contents. */}
      {toc.length > 1 && <SectionNav items={toc} label={u.sections} />}

      <div className="container-page grid gap-x-14 gap-y-14 py-10 md:py-12 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-14">
          {/* 6. Introduction. */}
          {summary && (
            <section aria-labelledby="overview">
              <h2 id="overview" className={h2}>{dict.site.summary}</h2>
              <p className="prose-read mt-4" lang={summary.lang}>{summary.text}</p>
              <p className="mt-3 flex max-w-[68ch] items-start gap-2 text-[0.86rem] text-ink-mute">
                <Info size={15} aria-hidden="true" className="mt-[0.2rem] shrink-0" />
                {summary.note}
              </p>
            </section>
          )}

          {claims.length === 0 && <p className="text-ink-mute">{dict.site.noClaims}</p>}

          {/* 7 to 13. History, architecture, deities, festivals and rituals, traditions, visitor information, location. */}
          {sections.map((s) => (
            <section key={s.key} aria-labelledby={s.key}>
              <h2 id={s.key} className={h2}>{sectionTitle[s.key]}</h2>
              {sectionLead[s.key] && <p className="measure mt-2 text-ink-soft">{sectionLead[s.key]}</p>}

              {s.key === "deities" && detail.deities.length > 0 && (
                <ul className="mt-5 max-w-[68ch] border-y border-line">
                  {detail.deities.map((d, i) => (
                    <li key={`${d.deities?.slug ?? d.local_name}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line py-3 first:border-t-0">
                      <span className="font-display text-[1.08rem]">
                        {d.deities ? <Link href={`/${locale}/deities/${d.deities.slug}`} className="link-quiet">{deityLabel(d)}</Link> : deityLabel(d)}
                      </span>
                      <span className="text-[0.86rem] text-ink-mute">{d.role === "presiding" ? dict.site.presidingDeity : dict.site.otherDeities}</span>
                    </li>
                  ))}
                </ul>
              )}

              {s.key === "festivals" && detail.festivals.length > 0 && (
                <ul className="mt-5 max-w-[68ch] border-y border-line">
                  {detail.festivals.map((f) => (
                    <li key={f.id} className="border-t border-line py-3 first:border-t-0">
                      <p className="font-display text-[1.08rem]">
                        {festivalSlugs.has(f.id) ? <Link href={`/${locale}/festivals/${festivalSlugs.get(f.id)}`} className="link-quiet">{localText(f.name_en, f.name_local, locale)}</Link> : localText(f.name_en, f.name_local, locale)}
                      </p>
                      {f.timing_text && <p className="text-[0.94rem] text-ink-soft" lang="en">{f.timing_text}</p>}
                    </li>
                  ))}
                </ul>
              )}

              {s.key === "visiting" && s.groups.length === 0 && (
                <p className="mt-4 flex max-w-[68ch] items-start gap-2.5 rounded-[var(--radius-control)] border border-dashed border-line-strong px-4 py-3 text-[0.96rem] text-ink-soft">
                  <Info size={17} aria-hidden="true" className="mt-[0.2rem] shrink-0 text-ink-mute" />
                  {u.visitingNone}
                </p>
              )}

              {s.key === "location" && (
                <div className="mt-5 max-w-[68ch]">
                  <dl className="border-b border-line">
                    <Fact label={dict.site.district}>
                      <Link href={`/${locale}/districts/${card.district_slug}`} className="link-quiet">{district}</Link>
                    </Fact>
                    {card.locality && <Fact label={dict.site.locality}>{localText(card.locality, card.locality_local, locale)}</Fact>}
                    <Fact label={u.coordinates}>
                      {card.lat != null && card.lng != null ? (
                        <>
                          <span lang="en" className="tabular font-mono text-[0.86rem]">{card.lat.toFixed(4)}, {card.lng.toFixed(4)}</span>
                          <span className="mt-0.5 block text-[0.84rem] text-ink-mute">
                            {dict.site.locationAccuracy}: {dict.accuracy[card.location_accuracy ?? "unknown"]}
                          </span>
                        </>
                      ) : (
                        <span className="text-ink-mute">{u.noPosition}</span>
                      )}
                    </Fact>
                  </dl>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <a href={directionsLink([card.name_en, card.locality, card.district_name_en])} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                      <Navigation size={17} aria-hidden="true" />
                      {u.directions}
                      <span className="sr-only"> ({dict.common.external})</span>
                    </a>
                    {card.lat != null && card.lng != null && (
                      <a href={osmLink(card.lat, card.lng)} target="_blank" rel="noopener noreferrer" className="btn btn-quiet btn-sm">
                        {dict.site.openMap} <ExternalLink size={14} aria-hidden="true" />
                        <span className="sr-only"> ({dict.common.external})</span>
                      </a>
                    )}
                  </div>
                  <p className="mt-2 text-[0.84rem] text-ink-mute">{u.directionsNote}</p>
                </div>
              )}

              {s.groups.map((g) => (
                <div key={g.type} className="mt-6">
                  {s.groups.length > 1 && <h3 className="mb-3 font-sans text-[0.92rem] font-semibold tracking-normal text-ink-mute">{dict.claimTypes[g.type]}</h3>}
                  <ul>
                    {g.items.map((c) => (<ClaimItem key={c.id} claim={c} locale={locale} dict={dict} />))}
                  </ul>
                </div>
              ))}
            </section>
          ))}

          {/* 14. Nearby in the record. Nearness is all this states: no relationship is implied. */}
          {nearby.length > 0 && (
            <section aria-labelledby="nearby">
              <h2 id="nearby" className={h2}>{u.nearby}</h2>
              <p className="measure mt-2 text-ink-soft">{u.nearbyNote}</p>
              <ul className="mt-4 max-w-[68ch] border-y border-line">
                {nearby.map(({ site, km }) => (
                  <li key={site.id} className="border-t border-line first:border-t-0">
                    <RecordRow site={site} locale={locale} dict={dict} trailing={<span className="tabular whitespace-nowrap">{u.km(roundKm(km))}</span>} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {card.known_gaps.length > 0 && (
            <section aria-labelledby="gaps">
              <h2 id="gaps" className={h2}>{dict.site.gaps}</h2>
              <p className="measure mt-2 text-ink-soft">{dict.site.gapsLead}</p>
              <ul className="mt-4 max-w-[68ch] list-disc space-y-1.5 pl-5 text-[0.98rem] text-ink-soft marker:text-accent-bright" lang="en">
                {card.known_gaps.map((g) => (<li key={g}>{g}</li>))}
              </ul>
              <p className="mt-4"><Link href={`${correctHref}&topic=new_information`} className="link-quiet inline-flex min-h-8 items-center gap-1.5 font-semibold"><PencilLine size={16} aria-hidden="true" />{u.gapsHelp}</Link></p>
            </section>
          )}

          {/* Outside material an editor approved. Kept apart from the statements, and never their evidence. */}
          <ExploreFurther resources={detail.resources} locale={locale} dict={dict} headingClass={h2} />

          {/* 15. Sources and evidence. */}
          {sources.length > 0 && (
            <section aria-labelledby="sources">
              <h2 id="sources" className={h2}>{dict.site.sourcesUsed}</h2>
              <ol className="mt-5 max-w-[68ch] border-y border-line">
                {sources.map((s) => {
                  const url = safeHttpUrl(s.url);
                  return (
                    <li key={s.id} className="grid grid-cols-[5.5rem_1fr] gap-3 border-t border-line py-3 text-[0.96rem] first:border-t-0">
                      <span className="pt-0.5 font-mono text-[0.76rem] text-ink-mute" lang="en">{s.code}</span>
                      <span lang="en" className="min-w-0 [overflow-wrap:anywhere]">
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet font-semibold">{s.title}</a>
                        ) : (
                          <span className="font-semibold">{s.title}</span>
                        )}
                        {s.publisher ? <span className="text-ink-mute">, {s.publisher}</span> : null}
                        <span className="block text-[0.86rem] text-ink-mute" lang={locale}>{dict.sources.reliability}: {dict.sources.reliabilityLabels[s.reliability]}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-4 text-[0.93rem]"><Link href={`/${locale}/sources`} className="link-quiet font-semibold">{dict.sources.title}</Link></p>
            </section>
          )}
        </div>

        <aside className="space-y-10 lg:sticky lg:top-36">
          {/* 16. Last updated. */}
          <section aria-labelledby="record" className="rounded-[var(--radius-card)] bg-sunken/70 p-5">
            <h2 id="record" className="font-sans text-[0.95rem] font-semibold tracking-normal">{dict.site.record}</h2>
            <dl className="mt-2.5">
              <Fact label={dict.site.recordUpdated}>{formatDate(card.updated_at, locale)}</Fact>
              <Fact label={dict.site.recordStage}>{dict.recordStatus[card.status]}</Fact>
              <Fact label={dict.site.recordOrigin}>{card.origin === "ai_assisted" ? dict.site.recordOriginAi : dict.site.recordOriginHuman}</Fact>
            </dl>
          </section>

          {/* Ways to add to this record. Each opens the contribution form with this place already chosen. */}
          <section aria-labelledby="add" className="rounded-[var(--radius-card)] border border-accent-soft bg-accent-soft/40 p-5">
            <h2 id="add" className="font-sans text-[0.95rem] font-semibold tracking-normal text-ink">{u.addTitle}</h2>
            <p className="mt-1.5 text-[0.9rem] text-ink-soft">{u.addLead}</p>
            <ul className="mt-3 border-t border-line text-[0.95rem]">
              {(["history", "ritual", "story", "source", "image", "new_information"] as const).map((k) => (
                <li key={k} className="border-b border-line last:border-b-0">
                  <Link href={`${correctHref}&topic=${k}`} className="group flex min-h-11 items-center justify-between gap-3 py-2 font-semibold no-underline hover:text-brand">
                    {k === "new_information" ? u.addOther : dict.ui.contribute.topics[k].title}
                    <ArrowRight size={15} aria-hidden="true" className="shrink-0 text-ink-mute transition-transform duration-[var(--duration-fast)] group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* 17. Related discoveries: links that follow recorded relationships only. */}
          <AsideBlock id="related" title={u.related}>
            <ul className="border-y border-line text-[0.96rem]">
              {[
                { href: `/${locale}/districts/${card.district_slug}`, label: u.relatedDistrict(district) },
                ...(presidingSlug ? [{ href: `/${locale}/deities/${presidingSlug}`, label: u.seeDeity }] : []),
                { href: `/${locale}/temples?type=${card.site_type}`, label: u.relatedKind },
                { href: `/${locale}/festivals`, label: u.relatedFestivals },
                ...(card.lat != null ? [{ href: `/${locale}/map`, label: u.relatedMap }] : []),
              ].map((l) => (
                <li key={l.href} className="border-t border-line first:border-t-0">
                  <Link href={l.href} className="group flex min-h-12 items-center justify-between gap-3 py-2.5 font-semibold no-underline hover:text-brand">
                    {l.label}
                    <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-ink-mute transition-transform duration-[var(--duration-fast)] group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </AsideBlock>
        </aside>
      </div>

      {/* 18. Share, correct, contribute. */}
      <footer className="border-t border-line bg-surface">
        <div className="container-page grid items-center gap-x-10 gap-y-5 py-10 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="h-sub">{u.actionsTitle}</h2>
            <p className="measure mt-1.5 text-ink-soft">{u.actionsBody}</p>
            <ShareBar title={name.text} url={absoluteUrl(locale, `/temples/${card.slug}`)} labels={dict.ui.share} className="mt-5" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={correctHref} className="btn btn-primary btn-sm">
              <PencilLine size={17} aria-hidden="true" />
              {dict.site.correct}
            </Link>
            <Link href={`${correctHref}&topic=image`} className="btn btn-quiet btn-sm">
              <Camera size={17} aria-hidden="true" />
              {u.photoOffer}
            </Link>
          </div>
        </div>
      </footer>
    </article>
  );
}
