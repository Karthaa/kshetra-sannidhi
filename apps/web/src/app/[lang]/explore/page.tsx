import { BookOpen, CalendarDays, ChevronRight, Compass, HandHeart, Library, Map as MapIcon, MapPinned, Sunrise, Trees, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/Section";
import { LampMark, TempleMark } from "@/components/icons";
import { getDictionary } from "@/i18n";
import { getCoverage, getDeityFacets, getFestivals, getSiteCards } from "@/lib/data";
import { listedStrings } from "@/i18n/listed";
import { listedMeta } from "@/lib/listed";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/explore", { title: dict.ui.explore.title, description: dict.ui.explore.lead });
}

export default async function ExplorePage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.explore;
  const n = dict.ui.nav;
  const listed = listedStrings(locale);
  const [cards, coverage, deities, festivals] = await Promise.all([getSiteCards(), getCoverage(), getDeityFacets(), getFestivals()]);
  const p = `/${locale}`;
  const located = cards.filter((c) => c.lat != null).length;
  const heritage = cards.filter((c) => c.site_type !== "temple" && c.site_type !== "temple_complex").length;

  type Way = { href: string; title: string; body: string; count?: number; icon: LucideIcon | typeof TempleMark };
  const ways: Way[] = [
    { href: `${p}/districts`, title: n.districts, body: u.districtsBody, count: coverage.length, icon: MapPinned },
    { href: `${p}/deities`, title: n.deities, body: u.deitiesBody, count: deities.length, icon: LampMark },
    { href: `${p}/temples`, title: n.temples, body: u.kindsBody, count: cards.length, icon: TempleMark },
    { href: `${p}/festivals`, title: n.festivals, body: u.festivalsBody, count: festivals.length, icon: CalendarDays },
    { href: `${p}/traditions`, title: n.traditions, body: u.traditionsBody, icon: HandHeart },
    { href: `${p}/heritage`, title: n.heritage, body: u.heritageBody, count: heritage, icon: Trees },
    { href: `${p}/stories`, title: n.stories, body: u.storiesBody, icon: BookOpen },
    { href: `${p}/map`, title: n.map, body: u.mapBody, count: located, icon: MapIcon },
    { href: `${p}/listed`, title: listed.short, body: listed.exploreBody, count: listedMeta.counts.listed, icon: Compass },
    { href: `${p}/calendar`, title: n.calendar, body: u.calendarBody, icon: Sunrise },
    { href: `${p}/sources`, title: n.sources, body: u.sourcesBody, icon: Library },
  ];

  return (
    <>
      <PageIntro title={u.title} lead={u.lead} />
      <div className="container-page py-10 md:py-12">
        <ul className="grid gap-x-14 border-b border-line md:grid-cols-2">
          {ways.map((w) => (
            <li key={w.href} className="border-t border-line">
              <Link href={w.href} className="group flex items-center gap-5 py-5 no-underline">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><w.icon size={26} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-3">
                    <span className="font-display text-[1.4rem] leading-snug transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{w.title}</span>
                    {w.count != null && <span className="tabular text-[0.9rem] font-semibold text-accent" lang="en">{w.count}</span>}
                  </span>
                  <span className="mt-0.5 block text-[0.96rem] text-ink-soft">{w.body}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-line-strong transition-[color,transform] duration-[var(--duration-base)] ease-[var(--ease-out-soft)] group-hover:translate-x-0.5 group-hover:text-brand" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="measure mt-8 text-[0.93rem] text-ink-mute">{dict.home.coverageNote}</p>
      </div>
    </>
  );
}
