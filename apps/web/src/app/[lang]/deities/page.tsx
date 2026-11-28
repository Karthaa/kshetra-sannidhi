import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { getDeityFacets, getSiteCards } from "@/lib/data";
import { localText } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/deities", { title: dict.ui.deities.title, description: dict.ui.deities.lead });
}

export default async function DeitiesPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.deities;
  const [facets, cards] = await Promise.all([getDeityFacets(), getSiteCards()]);
  // The names a deity goes by at individual places, exactly as recorded.
  const localNames = new Map<string, string[]>();
  for (const c of cards) {
    if (!c.deity_slug || !c.deity_local_name) continue;
    const list = localNames.get(c.deity_slug) ?? [];
    if (!list.includes(c.deity_local_name) && c.deity_local_name.toLowerCase() !== (c.deity_name_en ?? "").toLowerCase()) list.push(c.deity_local_name);
    localNames.set(c.deity_slug, list);
  }

  return (
    <>
      <PageIntro
        title={u.title}
        lead={u.lead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/explore`, label: dict.ui.nav.explore }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-10 md:py-12">
        <ul className="grid gap-x-14 border-b border-line md:grid-cols-2">
          {facets.map((f) => {
            const primary = localText(f.name_en, f.name_local, locale);
            const secondary = locale === "ml" ? (f.name_local.ml ? f.name_en : null) : f.name_local.ml;
            const names = localNames.get(f.slug) ?? [];
            return (
              <li key={f.slug} className="border-t border-line">
                <Link href={`/${locale}/deities/${f.slug}`} className="group flex items-center gap-4 py-4 no-underline">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <span className="font-display text-[1.45rem] leading-snug transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{primary}</span>
                      {secondary && <span className="font-display text-[1.05rem] text-ink-soft" lang={locale === "ml" ? "en" : "ml"}>{secondary}</span>}
                    </span>
                    {names.length > 0 && <span className="mt-0.5 block truncate text-[0.9rem] text-ink-mute" lang="en">{names.slice(0, 4).join(", ")}</span>}
                  </span>
                  <span className="tabular shrink-0 text-[0.9rem] text-ink-mute">{dict.ui.search.placesIn(f.site_count)}</span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-line-strong transition-[color,transform] duration-[var(--duration-base)] ease-[var(--ease-out-soft)] group-hover:translate-x-0.5 group-hover:text-brand" />
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="measure mt-8 text-[0.9rem] text-ink-mute">{u.vocabNote}</p>
      </div>
    </>
  );
}
