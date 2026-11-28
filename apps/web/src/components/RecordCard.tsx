import { MapPin } from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { localText, otherName, siteName } from "@/lib/format";
import type { SiteCard } from "@/lib/types";
import { Photo, creditText, hasPhoto } from "./Photo";
import { TypeMark } from "./icons";

/** What stands in for a photograph we do not have. It says so in words. */
export function PhotoPlaceholder({ site, dict, compact = false }: { site: Pick<SiteCard, "site_type">; dict: Dictionary; compact?: boolean }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-sunken text-ink-mute">
      <TypeMark type={site.site_type} size={compact ? 30 : 46} strokeWidth={1.5} className="text-line-strong" />
      {!compact && <span className="px-4 text-center text-[0.8rem]">{dict.ui.card.noPhoto}</span>}
    </div>
  );
}

export function BilingualName({ site, locale, className = "", secondaryClass = "" }: { site: Pick<SiteCard, "name_en" | "name_ml">; locale: Locale; className?: string; secondaryClass?: string }) {
  const name = siteName(site, locale);
  const other = otherName(site, locale);
  return (
    <>
      <span className={className} lang={name.lang}>{name.text}</span>
      {other && <span className={`block font-display font-normal text-ink-soft ${secondaryClass}`} lang={other.lang}>{other.text}</span>}
    </>
  );
}

export function RecordCard({ site, locale, dict, sizes = "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" }: { site: SiteCard; locale: Locale; dict: Dictionary; sizes?: string }) {
  const name = siteName(site, locale);
  const other = otherName(site, locale);
  const district = localText(site.district_name_en, site.district_name_local, locale);
  const deity = site.deity_name_en ? localText(site.deity_name_en, site.deity_name_local, locale) : null;
  const photo = hasPhoto(site);
  const reviewed = site.status === "human_reviewed" || site.status === "published";
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card transition-[border-color,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-out-soft)] hover:border-line-strong hover:shadow-float">
      <div className="aspect-[3/2] overflow-hidden border-b border-line bg-sunken">
        {photo ? (
          <Photo site={site} alt="" sizes={sizes} className="transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out-soft)] group-hover:scale-[1.03]" />
        ) : (
          <PhotoPlaceholder site={site} dict={dict} />
        )}
      </div>
      <div className="flex flex-1 flex-col px-5 pb-4 pt-4">
        <p className="kicker">{dict.siteTypes[site.site_type]}</p>
        <h3 className="mt-1 text-[1.24rem] leading-snug" lang={name.lang}>
          <Link href={`/${locale}/temples/${site.slug}`} className="no-underline after:absolute after:inset-0 group-hover:text-brand">
            {name.text}
          </Link>
        </h3>
        {other && <p className="mt-0.5 font-display text-[0.98rem] text-ink-soft" lang={other.lang}>{other.text}</p>}
        <p className="mt-3 flex items-start gap-1.5 text-[0.95rem] text-ink-soft">
          <MapPin size={16} aria-hidden="true" className="mt-[0.28rem] shrink-0 text-accent" />
          <span>{[localText(site.locality, site.locality_local, locale), district].filter(Boolean).join(", ")}</span>
        </p>
        {deity && (
          <p className="mt-1 pl-[1.4rem] text-[0.95rem] text-ink-soft">
            <span className="text-ink-mute">{dict.card.presiding}: </span>
            {deity}
            {locale === "en" && site.deity_local_name && site.deity_local_name.toLowerCase() !== deity.toLowerCase() ? <span className="text-ink-mute"> ({site.deity_local_name})</span> : null}
          </p>
        )}
        <div className="mt-auto pt-4">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-[0.84rem] text-ink-mute">
            <span className="tabular">{dict.card.statements(site.claim_count)}</span>
            <span className="tabular">{dict.card.sources(site.source_count)}</span>
            <span className={`ml-auto font-medium ${reviewed ? "text-st-verified" : "text-accent"}`}>{reviewed ? dict.ui.card.reviewed : dict.ui.card.awaitingReview}</span>
          </p>
          {photo && <p className="mt-1.5 truncate text-[0.76rem] text-ink-mute" lang="en">{dict.ui.card.photoBy}: {creditText(site)}</p>}
        </div>
      </div>
    </article>
  );
}

/**
 * A record as a search result: compact and information-rich. A small picture,
 * both names, kind and place, presiding deity, a short summary and the evidence line.
 */
export function ResultRow({ site, locale, dict }: { site: SiteCard; locale: Locale; dict: Dictionary }) {
  const name = siteName(site, locale);
  const other = otherName(site, locale);
  const district = localText(site.district_name_en, site.district_name_local, locale);
  const deity = site.deity_name_en ? localText(site.deity_name_en, site.deity_name_local, locale) : null;
  const summary = locale === "ml" ? site.summary_ml ?? site.summary_en : site.summary_en;
  const reviewed = site.status === "human_reviewed" || site.status === "published";
  return (
    <article className="group relative grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 py-5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-x-6">
      <div className="h-[4.5rem] overflow-hidden rounded-[var(--radius-control)] border border-line bg-sunken sm:h-24">
        {hasPhoto(site) ? <Photo site={site} alt="" sizes="(min-width: 640px) 120px, 72px" /> : <PhotoPlaceholder site={site} dict={dict} compact />}
      </div>
      <div className="min-w-0">
        <p className="text-[0.84rem] text-ink-mute">
          <span className="font-semibold text-accent">{dict.siteTypes[site.site_type]}</span>
          <span aria-hidden="true"> · </span>
          {[localText(site.locality, site.locality_local, locale), district].filter(Boolean).join(", ")}
        </p>
        <h3 className="mt-0.5 text-[1.22rem] leading-snug" lang={name.lang}>
          <Link href={`/${locale}/temples/${site.slug}`} className="no-underline after:absolute after:inset-0 group-hover:text-brand">{name.text}</Link>
        </h3>
        {other && <p className="mt-0.5 font-display text-[0.98rem] text-ink-soft" lang={other.lang}>{other.text}</p>}
        {deity && (
          <p className="mt-1.5 text-[0.93rem] text-ink-soft">
            <span className="text-ink-mute">{dict.card.presiding}: </span>
            {deity}
          </p>
        )}
        {summary && <p className="mt-1.5 line-clamp-2 max-w-[72ch] text-[0.95rem] text-ink-soft" lang={locale === "ml" && site.summary_ml ? "ml" : "en"}>{summary}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.84rem] text-ink-mute">
          <span className="tabular">{dict.card.statements(site.claim_count)}</span>
          <span className="tabular">{dict.card.sources(site.source_count)}</span>
          <span className={`font-medium ${reviewed ? "text-st-verified" : "text-ink-soft"}`}>{reviewed ? dict.ui.card.reviewed : dict.ui.card.awaitingReview}</span>
        </p>
      </div>
    </article>
  );
}

export function CardGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

/** A record as one row of a list: a small picture, the name, and where it is. */
export function RecordRow({ site, locale, dict, trailing }: { site: SiteCard; locale: Locale; dict: Dictionary; trailing?: React.ReactNode }) {
  const name = siteName(site, locale);
  const district = localText(site.district_name_en, site.district_name_local, locale);
  return (
    <div className="group relative flex items-center gap-4 py-3.5">
      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-[var(--radius-control)] border border-line bg-sunken">
        {hasPhoto(site) ? <Photo site={site} alt="" sizes="80px" /> : <PhotoPlaceholder site={site} dict={dict} compact />}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-[1.08rem] leading-snug" lang={name.lang}>
          <Link href={`/${locale}/temples/${site.slug}`} className="no-underline after:absolute after:inset-0 group-hover:text-brand">{name.text}</Link>
        </h3>
        <p className="mt-0.5 truncate text-[0.9rem] text-ink-mute">{[localText(site.locality, site.locality_local, locale), district].filter(Boolean).join(", ")}</p>
      </div>
      {trailing && <div className="shrink-0 text-right text-[0.86rem] text-ink-mute">{trailing}</div>}
    </div>
  );
}
