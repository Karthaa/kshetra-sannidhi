import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { localText, otherName, siteName } from "@/lib/format";
import type { SiteCard, SiteType } from "@/lib/types";
import { PinIcon, TypeMark } from "./icons";

const TINT: Record<SiteType, string> = {
  temple: "from-laterite-soft to-brass-soft text-laterite",
  temple_complex: "from-laterite-soft to-brass-soft text-laterite",
  kavu: "from-grove-soft to-brass-soft text-grove",
  shrine: "from-brass-soft to-laterite-soft text-brass",
  cave_temple: "from-paper-deep to-line text-ink-soft",
  family_temple: "from-paper-deep to-brass-soft text-ink-soft",
  other: "from-paper-deep to-brass-soft text-ink-soft",
};

export function SiteArt({ site, dict, className = "" }: { site: Pick<SiteCard, "site_type" | "image_url" | "name_en" | "name_ml">; dict: Dictionary; className?: string }) {
  if (site.image_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- licensed remote images; attribution shown on the record page
      <img src={site.image_url} alt="" loading="lazy" decoding="async" className={`h-full w-full object-cover ${className}`} />
    );
  }
  return (
    <div className={`relative grid h-full w-full place-items-center bg-gradient-to-br ${TINT[site.site_type]} ${className}`} role="img" aria-label={dict.card.noImage}>
      <TypeMark type={site.site_type} size={72} strokeWidth={1.4} className="opacity-70" />
    </div>
  );
}

export function TempleCard({ site, locale, dict }: { site: SiteCard; locale: Locale; dict: Dictionary }) {
  const name = siteName(site, locale);
  const other = otherName(site, locale);
  const district = localText(site.district_name_en, site.district_name_local, locale);
  const deity = site.deity_name_en ? localText(site.deity_name_en, site.deity_name_local, locale) : null;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong">
      <div className={`overflow-hidden border-b border-line ${site.image_url ? "aspect-[16/9]" : "aspect-[16/6]"}`}>
        <SiteArt site={site} dict={dict} />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="eyebrow">{dict.siteTypes[site.site_type]}</p>
        <h3 className="mt-1.5 text-[1.25rem]" lang={name.lang}>
          <Link href={`/${locale}/temples/${site.slug}`} className="no-underline after:absolute after:inset-0 group-hover:text-laterite-deep">
            {name.text}
          </Link>
        </h3>
        {other && <p className="mt-0.5 text-[0.9rem] text-ink-mute" lang={other.lang}>{other.text}</p>}
        <p className="mt-3 flex items-start gap-1.5 text-[0.95rem] text-ink-soft">
          <PinIcon size={16} className="mt-[0.3rem] shrink-0 text-brass" />
          <span>{[site.locality, district].filter(Boolean).join(", ")}</span>
        </p>
        {deity && (
          <p className="mt-1 text-[0.95rem] text-ink-soft">
            <span className="text-ink-mute">{dict.card.presiding}: </span>
            {deity}
            {locale === "en" && site.deity_local_name ? <span className="text-ink-mute"> ({site.deity_local_name})</span> : null}
          </p>
        )}
        <p className="mt-auto pt-4 text-[0.82rem] font-medium text-ink-mute">
          {dict.card.statements(site.claim_count)} · {dict.card.sources(site.source_count)}
        </p>
      </div>
    </article>
  );
}

export function CardGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}
