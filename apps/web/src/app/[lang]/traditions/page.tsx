import type { Metadata } from "next";
import { EmptyState, PageIntro } from "@/components/Section";
import { JumpNav, StatementList } from "@/components/StatementList";
import { getDictionary } from "@/i18n";
import { getClaimsByType } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import type { ClaimType } from "@/lib/types";

// Legends have their own page under Stories, so this page stays with practice.
const TYPES: ClaimType[] = ["ritual", "offering", "tradition"];

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/traditions", { title: dict.traditions.title, description: dict.traditions.lead });
}

export default async function TraditionsPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const claims = await getClaimsByType(TYPES);
  const groups = TYPES.map((t) => ({ type: t, items: claims.filter((c) => c.claim_type === t) })).filter((g) => g.items.length > 0);

  return (
    <>
      <PageIntro
        title={dict.traditions.title}
        lead={dict.traditions.lead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/explore`, label: dict.ui.nav.explore }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-8 md:py-10">
        {groups.length === 0 && <EmptyState title={dict.traditions.none} />}
        {groups.length > 1 && <JumpNav label={dict.traditions.title} items={groups.map((g) => ({ id: g.type, label: dict.claimTypes[g.type], count: g.items.length }))} />}
        {groups.map((g) => (
          <section key={g.type} id={g.type} aria-labelledby={`h-${g.type}`} className="mt-12 scroll-mt-24">
            <h2 id={`h-${g.type}`} className="h-section mb-7">{dict.claimTypes[g.type]}</h2>
            <StatementList claims={g.items} locale={locale} dict={dict} />
          </section>
        ))}
      </div>
    </>
  );
}
