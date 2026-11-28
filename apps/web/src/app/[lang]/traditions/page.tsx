import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/Section";
import { StatusChip } from "@/components/StatusChip";
import { getDictionary } from "@/i18n";
import { getClaimsByType } from "@/lib/data";
import { localText, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import type { ClaimType } from "@/lib/types";

const TYPES: ClaimType[] = ["ritual", "offering", "tradition", "legend"];

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.traditions.title, description: dict.traditions.lead, alternates: languageAlternates("/traditions") };
}

export default async function TraditionsPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const claims = await getClaimsByType(TYPES);
  const groups = TYPES.map((t) => ({ type: t, items: claims.filter((c) => c.claim_type === t) })).filter((g) => g.items.length > 0);

  return (
    <>
      <PageIntro eyebrow={dict.home.eyebrow} title={dict.traditions.title} lead={dict.traditions.lead} />
      <div className="container-page py-10">
        {groups.length === 0 && <p className="text-ink-mute">{dict.traditions.none}</p>}
        {groups.length > 1 && (
          <nav aria-label={dict.traditions.title} className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <a key={g.type} href={`#${g.type}`} className="rounded-full border border-line-strong bg-surface px-3 py-1 text-[0.88rem] font-medium no-underline hover:border-laterite hover:text-laterite-deep">
                {dict.claimTypes[g.type]} <span className="text-ink-mute" lang="en">{g.items.length}</span>
              </a>
            ))}
          </nav>
        )}
        {groups.map((g) => (
          <section key={g.type} id={g.type} aria-labelledby={`h-${g.type}`} className="mt-12 scroll-mt-6 first:mt-0">
            <h2 id={`h-${g.type}`} className="text-[1.6rem]">{dict.claimTypes[g.type]}</h2>
            <div className="rule-brass mt-3" />
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
              {g.items.map((c) => {
                const where = siteName(c.site, locale);
                const translated = locale === "ml" && c.statement_ml;
                return (
                  <li key={c.id} className="flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5">
                    <StatusChip status={c.status} dict={dict} />
                    <p className="mt-3 text-[0.98rem] text-ink" lang={translated ? "ml" : "en"}>{translated ? c.statement_ml : c.statement}</p>
                    {translated && <p className="mt-1 text-[0.78rem] text-ink-mute">{dict.site.machineTranslation}</p>}
                    <p className="mt-auto pt-4 text-[0.9rem]">
                      <Link href={`/${locale}/temples/${c.site.slug}#claim-${c.id.slice(0, 8)}`} className="link-quiet font-medium" lang={where.lang}>{where.text}</Link>
                      <span className="text-ink-mute">, {localText(c.site.district_name_en, c.site.district_name_local, locale)}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
