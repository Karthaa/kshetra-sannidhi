import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClaimItem } from "@/components/Claim";
import { SiteArt } from "@/components/TempleCard";
import { ExternalIcon, InfoIcon, PinIcon } from "@/components/icons";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { getSiteCards, getSiteDetail } from "@/lib/data";
import { formatDate, localText, osmLink, otherName, safeHttpUrl, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import type { ClaimRow, ClaimType, SiteDetail, SourceRow } from "@/lib/types";

const CLAIM_ORDER: ClaimType[] = [
  "deity", "location", "founding", "history", "inscription", "architecture", "heritage_status",
  "legend", "festival", "ritual", "offering", "tradition", "administration", "visitor_info", "other",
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
  return {
    title: `${name}, ${place}`,
    description: summary?.slice(0, 200) ?? undefined,
    alternates: languageAlternates(`/temples/${slug}`),
  };
}

type SourceRef = Pick<SourceRow, "id" | "code" | "title" | "publisher" | "url" | "reliability" | "category">;

function sourcesOf(claims: ClaimRow[]): SourceRef[] {
  const seen = new Map<string, SourceRef>();
  for (const c of claims) for (const e of c.claim_evidence) if (e.sources && !seen.has(e.sources.id)) seen.set(e.sources.id, e.sources);
  return [...seen.values()].sort((a, b) => a.code.localeCompare(b.code));
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 border-t border-line py-2.5 first:border-0 first:pt-0">
      <dt className="text-[0.85rem] font-semibold text-ink-mute">{label}</dt>
      <dd className="text-[0.95rem] text-ink">{children}</dd>
    </div>
  );
}

function QuickFacts({ detail, locale, dict }: { detail: SiteDetail; locale: Locale; dict: Dictionary }) {
  const { card } = detail;
  const presiding = detail.deities.filter((d) => d.role === "presiding");
  const others = detail.deities.filter((d) => d.role === "subsidiary");
  const deityLabel = (d: SiteDetail["deities"][number]) => {
    const canonical = d.deities ? localText(d.deities.name_en, d.deities.name_local, locale) : "";
    const local = localText(d.local_name, d.local_name_local, locale);
    if (canonical && local && local.toLowerCase() !== canonical.toLowerCase()) return `${canonical} (${local})`;
    return canonical || local;
  };
  const org = card.managing_org_name_en ? localText(card.managing_org_name_en, card.managing_org_name_local, locale) : null;
  return (
    <section aria-labelledby="facts" className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card">
      <h2 id="facts" className="text-[1.15rem]">{dict.site.quickFacts}</h2>
      <dl className="mt-4">
        <Fact label={dict.site.type}>{dict.siteTypes[card.site_type]}</Fact>
        <Fact label={dict.site.presidingDeity}>{presiding.length ? presiding.map(deityLabel).join(", ") : <span className="text-ink-mute">{dict.site.unknown}</span>}</Fact>
        {others.length > 0 && <Fact label={dict.site.otherDeities}>{others.map(deityLabel).join(", ")}</Fact>}
        <Fact label={dict.site.managedBy}>{org ?? <span className="text-ink-mute">{dict.site.unknown}</span>}</Fact>
        <Fact label={dict.site.district}>
          <Link href={`/${locale}/districts/${card.district_slug}`} className="link-quiet">{localText(card.district_name_en, card.district_name_local, locale)}</Link>
        </Fact>
        {card.locality && <Fact label={dict.site.locality}>{localText(card.locality, card.locality_local, locale)}</Fact>}
        <Fact label={dict.site.location}>
          {card.lat != null && card.lng != null ? (
            <>
              <span lang="en" className="font-mono text-[0.85rem]">{card.lat.toFixed(4)}, {card.lng.toFixed(4)}</span>
              <span className="mt-0.5 block text-[0.82rem] text-ink-mute">
                {dict.site.locationAccuracy}: {dict.accuracy[card.location_accuracy ?? "unknown"]}
              </span>
              <a href={osmLink(card.lat, card.lng)} target="_blank" rel="noopener noreferrer" className="link-quiet mt-1 inline-flex items-center gap-1 text-[0.9rem] font-medium">
                {dict.site.openMap} <ExternalIcon size={13} />
                <span className="sr-only"> ({dict.common.external})</span>
              </a>
            </>
          ) : (
            <span className="text-ink-mute">{dict.site.unknown}</span>
          )}
        </Fact>
      </dl>
    </section>
  );
}

export default async function TemplePage({ params }: PageProps<"/[lang]/temples/[slug]">) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const detail = await getSiteDetail(slug);
  if (!detail) notFound();

  const { card, claims } = detail;
  const name = siteName(card, locale);
  const other = otherName(card, locale);
  const district = localText(card.district_name_en, card.district_name_local, locale);
  const shownNames = new Set([name.text, other?.text].filter(Boolean));
  const alternates = detail.names.filter((n) => !shownNames.has(n.name));
  const summary = locale === "ml" && card.summary_ml ? { text: card.summary_ml, lang: "ml", note: dict.site.summaryNoteMt } : card.summary_en ? { text: card.summary_en, lang: "en", note: dict.site.summaryNote } : null;
  const groups = CLAIM_ORDER.map((type) => ({ type, items: claims.filter((c) => c.claim_type === type) })).filter((g) => g.items.length > 0);
  const sources = sourcesOf(claims);
  const imageSource = safeHttpUrl(card.image_source_page_url);

  return (
    <article>
      <header className="border-b border-line bg-paper-deep/40">
        <div className="container-page py-8 md:py-10">
          <nav aria-label="Breadcrumb" className="text-[0.88rem] text-ink-mute">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li><Link href={`/${locale}`} className="link-quiet">{dict.site.breadcrumbHome}</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href={`/${locale}/temples`} className="link-quiet">{dict.nav.temples}</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href={`/${locale}/districts/${card.district_slug}`} className="link-quiet">{district}</Link></li>
            </ol>
          </nav>
          <div className="mt-5 grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="eyebrow">{dict.siteTypes[card.site_type]}</p>
              <h1 className="h-page mt-2" lang={name.lang}>{name.text}</h1>
              {other && <p className="mt-2 text-[1.2rem] text-ink-soft" lang={other.lang}>{other.text}</p>}
              <p className="mt-4 flex items-start gap-1.5 text-ink-soft">
                <PinIcon size={18} className="mt-1 shrink-0 text-brass" />
                <span>{[localText(card.locality, card.locality_local, locale), district].filter(Boolean).join(", ")}</span>
              </p>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-brass/40 bg-brass-soft/60 px-3 py-1 text-[0.85rem] font-semibold text-ink">
                <InfoIcon size={15} className="text-brass" />
                {dict.recordStatus[card.status]}
              </p>
            </div>
            <figure>
              <div className="aspect-[16/10] overflow-hidden rounded-[var(--radius-card)] border border-line shadow-card">
                <SiteArt site={card} dict={dict} />
              </div>
              <figcaption className="mt-2 text-[0.8rem] text-ink-mute">
                {card.image_url ? (
                  <>
                    {dict.site.imageCredit}: {card.image_author ?? dict.site.unknown}
                    {card.image_licence ? `, ${card.image_licence}` : ""}
                    {imageSource && (<> · <a href={imageSource} target="_blank" rel="noopener noreferrer" className="link-quiet">{dict.sources.visit}</a></>)}
                  </>
                ) : (
                  dict.card.noImage
                )}
              </figcaption>
            </figure>
          </div>
        </div>
      </header>

      <div className="container-page grid gap-10 py-10 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0 space-y-12">
          {summary && (
            <section aria-labelledby="overview">
              <h2 id="overview" className="text-[1.6rem]">{dict.site.summary}</h2>
              <div className="rule-brass mt-3" />
              <p className="mt-4 text-[1.08rem] text-ink" lang={summary.lang}>{summary.text}</p>
              <p className="mt-3 flex items-start gap-2 text-[0.85rem] text-ink-mute">
                <InfoIcon size={15} className="mt-[0.2rem] shrink-0" />
                {summary.note}
              </p>
            </section>
          )}

          <section aria-labelledby="claims">
            <h2 id="claims" className="text-[1.6rem]">{dict.site.claimsTitle}</h2>
            <div className="rule-brass mt-3" />
            <p className="mt-3 max-w-2xl text-ink-soft">{dict.site.claimsLead}</p>
            {groups.length === 0 && <p className="mt-6 text-ink-mute">{dict.site.noClaims}</p>}
            {groups.map((g) => (
              <div key={g.type} className="mt-8">
                <h3 className="text-[1.2rem]">{dict.claimTypes[g.type]}</h3>
                <ul className="mt-3 space-y-4">
                  {g.items.map((c) => (<ClaimItem key={c.id} claim={c} locale={locale} dict={dict} />))}
                </ul>
              </div>
            ))}
          </section>

          {detail.festivals.length > 0 && (
            <section aria-labelledby="festivals">
              <h2 id="festivals" className="text-[1.6rem]">{dict.site.festivals}</h2>
              <div className="rule-brass mt-3" />
              <ul className="mt-5 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
                {detail.festivals.map((f) => (
                  <li key={f.id} className="px-5 py-3.5">
                    <p className="font-semibold">{localText(f.name_en, f.name_local, locale)}</p>
                    {f.timing_text && <p className="text-[0.93rem] text-ink-soft" lang="en">{f.timing_text}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {card.known_gaps.length > 0 && (
            <section aria-labelledby="gaps">
              <h2 id="gaps" className="text-[1.6rem]">{dict.site.gaps}</h2>
              <div className="rule-brass mt-3" />
              <p className="mt-3 text-ink-soft">{dict.site.gapsLead}</p>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-[0.98rem] text-ink-soft marker:text-brass" lang="en">
                {card.known_gaps.map((g) => (<li key={g}>{g}</li>))}
              </ul>
            </section>
          )}

          {sources.length > 0 && (
            <section aria-labelledby="sources">
              <h2 id="sources" className="text-[1.6rem]">{dict.site.sourcesUsed}</h2>
              <div className="rule-brass mt-3" />
              <ol className="mt-5 space-y-3">
                {sources.map((s) => {
                  const url = safeHttpUrl(s.url);
                  return (
                    <li key={s.id} className="flex gap-3 text-[0.95rem]">
                      <span className="mt-0.5 shrink-0 font-mono text-[0.75rem] text-ink-mute" lang="en">{s.code}</span>
                      <span lang="en">
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet font-medium">{s.title}</a>
                        ) : (
                          <span className="font-medium">{s.title}</span>
                        )}
                        {s.publisher ? <span className="text-ink-mute"> · {s.publisher}</span> : null}
                        <span className="text-ink-mute" lang={locale}> · {dict.sources.reliability}: {dict.sources.reliabilityLabels[s.reliability]}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-4 text-[0.9rem]"><Link href={`/${locale}/sources`} className="link-quiet">{dict.sources.title}</Link></p>
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6">
          <QuickFacts detail={detail} locale={locale} dict={dict} />

          {alternates.length > 0 && (
            <section aria-labelledby="names" className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card">
              <h2 id="names" className="text-[1.15rem]">{dict.site.alsoKnown}</h2>
              <ul className="mt-3 space-y-1.5 text-[0.95rem]">
                {alternates.map((n) => (
                  <li key={`${n.language_code}-${n.name}`} lang={n.language_code}>
                    {n.name}
                    {n.as_found_in_source && <span className="text-[0.8rem] text-ink-mute" lang={locale}> ({dict.site.asFound})</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="record" className="rounded-[var(--radius-card)] border border-line bg-paper-deep/50 p-5">
            <h2 id="record" className="text-[1.15rem]">{dict.site.record}</h2>
            <dl className="mt-4">
              <Fact label={dict.site.recordStage}>{dict.recordStatus[card.status]}</Fact>
              <Fact label={dict.site.recordOrigin}>{card.origin === "ai_assisted" ? dict.site.recordOriginAi : dict.site.recordOriginHuman}</Fact>
              <Fact label={dict.site.recordUpdated}>{formatDate(card.updated_at, locale)}</Fact>
            </dl>
            <Link href={`/${locale}/contribute?site=${card.slug}`} className="btn btn-ghost mt-4 w-full">{dict.site.correct}</Link>
          </section>
        </aside>
      </div>
    </article>
  );
}
