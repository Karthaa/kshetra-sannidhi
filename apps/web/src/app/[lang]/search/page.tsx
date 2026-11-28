import { CalendarDays, ChevronRight, MapPin, Repeat, Search, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/Pagination";
import { ResultRow } from "@/components/RecordCard";
import { SearchCombobox } from "@/components/SearchCombobox";
import { EmptyState, MoreLink, PageIntro } from "@/components/Section";
import { LampMark } from "@/components/icons";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { getFestivals, getSearchIndex, getSiteCards, getSiteConfig, searchSites } from "@/lib/data";
import { localText, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import { searchStrings } from "@/lib/nav";
import { preferFirm, rankAll, type SearchEntry } from "@/lib/search";
import type { FestivalListing, SiteCard } from "@/lib/types";

const KINDS = ["site", "festival", "deity", "district"] as const;
type Kind = (typeof KINDS)[number];
/** How many of each kind the combined view shows before offering the full list. */
const PREVIEW: Record<Kind, number> = { site: 6, festival: 6, deity: 6, district: 6 };
const PAGE_SIZE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const [locale, config] = await Promise.all([getLocale(), getSiteConfig()]);
  const dict = getDictionary(locale);
  return {
    title: dict.ui.searchPage.title,
    description: dict.ui.searchPage.lead,
    alternates: languageAlternates("/search"),
    // A page of search results is never worth indexing, whatever the query.
    robots: { index: false, follow: !config.previewMode },
  };
}

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().slice(0, 120) || undefined;
}

/** A deity or district: its name in both scripts, how many places it has, and where it leads. */
function NameRow({ entry, href, locale, dict, icon }: { entry: SearchEntry; href: string; locale: Locale; dict: Dictionary; icon: React.ReactNode }) {
  const primary = locale === "ml" ? entry.ml ?? entry.en : entry.en;
  const secondary = locale === "ml" ? (entry.ml ? entry.en : null) : entry.ml;
  return (
    <Link href={href} className="group flex min-h-16 items-center gap-4 py-3 no-underline">
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-display text-[1.22rem] leading-snug transition-colors duration-[var(--duration-fast)] group-hover:text-brand">{primary}</span>
          {secondary && <span className="font-display text-[0.98rem] text-ink-soft" lang={locale === "ml" ? "en" : "ml"}>{secondary}</span>}
        </span>
        <span className="tabular mt-0.5 block text-[0.9rem] text-ink-mute">{dict.ui.search.placesIn(entry.count ?? 0)}</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-line-strong transition-[color,transform] duration-[var(--duration-base)] ease-[var(--ease-out-soft)] group-hover:translate-x-0.5 group-hover:text-brand" />
    </Link>
  );
}

/** A festival, with its timing exactly as the source words it and the place it is recorded at. */
function FestivalRow({ festival, locale, dict }: { festival: FestivalListing; locale: Locale; dict: Dictionary }) {
  const where = siteName(festival.site, locale);
  return (
    <div className="flex items-start gap-4 py-4">
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><CalendarDays size={18} /></span>
      <div className="min-w-0">
        <h3 className="text-[1.22rem] leading-snug">
          <Link href={`/${locale}/temples/${festival.site.slug}#festivals`} className="no-underline hover:text-brand">{localText(festival.name_en, festival.name_local, locale)}</Link>
        </h3>
        {festival.timing_text && (
          <p className="mt-1 flex items-start gap-1.5 text-[0.95rem] text-ink-soft">
            <Repeat size={14} aria-hidden="true" className="mt-[0.32rem] shrink-0 text-accent" />
            <span lang="en">{festival.timing_text}</span>
          </p>
        )}
        <p className="mt-1 text-[0.92rem] text-ink-mute">
          {dict.festivals.at} <span className="font-semibold text-ink-soft" lang={where.lang}>{where.text}</span>, {localText(festival.site.district_name_en, festival.site.district_name_local, locale)}
        </p>
      </div>
    </div>
  );
}

async function Results({ searchParams, locale, dict }: { searchParams: PageProps<"/[lang]/search">["searchParams"]; locale: Locale; dict: Dictionary }) {
  const sp = await searchParams;
  const t = dict.ui.searchPage;
  const u = dict.ui.list;
  const q = first(sp.q);
  const kindParam = first(sp.kind);
  const only = (KINDS as readonly string[]).includes(kindParam ?? "") ? (kindParam as Kind) : undefined;

  const box = (
    <div className="max-w-[44rem]">
      <SearchCombobox key={q ?? ""} locale={locale} t={searchStrings(dict)} defaultValue={q ?? ""} size="lg" />
      <p className="mt-2.5 text-[0.88rem] text-ink-mute">{dict.ui.search.hint}</p>
    </div>
  );

  if (!q) {
    return (
      <>
        {box}
        <div className="mt-8">
          <EmptyState title={t.emptyTitle} body={t.emptyBody} icon={<Search size={26} aria-hidden="true" />}>
            <Link href={`/${locale}/temples`} className="btn btn-primary">{u.tryAll}</Link>
            <Link href={`/${locale}/districts`} className="btn btn-secondary">{u.tryDistricts}</Link>
            <Link href={`/${locale}/deities`} className="btn btn-secondary">{u.tryDeities}</Link>
            <Link href={`/${locale}/festivals`} className="btn btn-secondary">{dict.festivals.title}</Link>
          </EmptyState>
        </div>
      </>
    );
  }

  const [index, found, cards, festivals] = await Promise.all([getSearchIndex(), searchSites({ q }), getSiteCards(), getFestivals()]);
  const ranked = preferFirm(rankAll(q, index));

  // Places: names that match come first, spelling variants included, then places whose record text mentions the words.
  const cardBySlug = new Map(cards.map((c) => [c.slug, c]));
  const sites: SiteCard[] = [];
  const seen = new Set<string>();
  const best: Record<Kind, number> = { site: 0, festival: 0, deity: 0, district: 0 };
  const entries: Record<Exclude<Kind, "site">, SearchEntry[]> = { festival: [], deity: [], district: [] };
  for (const r of ranked) {
    const k = r.entry.kind;
    best[k] = Math.max(best[k], r.score);
    if (k !== "site") entries[k].push(r.entry);
    else {
      const card = cardBySlug.get(r.entry.slug);
      if (card && !seen.has(card.slug)) {
        seen.add(card.slug);
        sites.push(card);
      }
    }
  }
  for (const card of found) {
    if (seen.has(card.slug)) continue;
    seen.add(card.slug);
    sites.push(card);
  }
  if (sites.length > 0 && best.site === 0) best.site = 40;
  const festivalById = new Map(festivals.map((f) => [f.id, f]));
  const festivalRows = entries.festival.map((e) => festivalById.get(e.slug)).filter((f): f is FestivalListing => Boolean(f));

  const counts: Record<Kind, number> = { site: sites.length, festival: festivalRows.length, deity: entries.deity.length, district: entries.district.length };
  const total = KINDS.reduce((n, k) => n + counts[k], 0);
  const present = KINDS.filter((k) => counts[k] > 0).sort((a, b) => best[b] - best[a]);
  const active = only && counts[only] > 0 ? only : undefined;
  const groups = active ? [active] : present;

  const hrefWith = (changes: { kind?: Kind; page?: number }) => {
    const params = new URLSearchParams({ q });
    if (changes.kind) params.set("kind", changes.kind);
    if (changes.page && changes.page > 1) params.set("page", String(changes.page));
    return `/${locale}/search?${params.toString()}`;
  };

  const size = active ? counts[active] : 0;
  const pages = Math.max(1, Math.ceil(size / PAGE_SIZE));
  const page = active ? Math.min(pages, Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1)) : 1;
  const slice = <T,>(k: Kind, rows: T[]): T[] => (active ? rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : rows.slice(0, PREVIEW[k]));

  return (
    <>
      {box}

      <p className="tabular mt-8 text-[1.02rem] font-semibold text-ink-soft" role="status">
        {t.resultsFor(total, q)}
        {active && pages > 1 && <span className="font-normal text-ink-mute">. {u.showing((page - 1) * PAGE_SIZE + 1, Math.min(page * PAGE_SIZE, size), size)}</span>}
      </p>

      {total === 0 && (
        <div className="mt-5">
          <EmptyState title={dict.discover.none} body={t.noneBody} icon={<SearchX size={26} aria-hidden="true" />}>
            <Link href={`/${locale}/temples`} className="btn btn-primary">{u.tryAll}</Link>
            <Link href={`/${locale}/districts`} className="btn btn-secondary">{u.tryDistricts}</Link>
            <Link href={`/${locale}/deities`} className="btn btn-secondary">{u.tryDeities}</Link>
            <Link href={`/${locale}/contribute?topic=new_site`} className="btn btn-quiet">{dict.home.contributeButton}</Link>
          </EmptyState>
        </div>
      )}

      {present.length > 1 && (
        <nav aria-label={t.kinds} className="mt-4 border-b border-line">
          <ul className="no-scrollbar strip-fade -mb-px flex gap-1 overflow-x-auto">
            {[undefined, ...present].map((k) => {
              const current = k === active;
              return (
                <li key={k ?? "all"} className="shrink-0">
                  <Link
                    href={hrefWith({ kind: k })}
                    aria-current={current ? "true" : undefined}
                    className={`inline-flex h-12 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[0.95rem] font-semibold no-underline transition-colors duration-[var(--duration-fast)] ${current ? "border-accent-bright text-brand" : "border-transparent text-ink-mute hover:text-ink"}`}
                  >
                    {k ? t.groups[k] : t.all}
                    <span className="tabular text-[0.84rem] font-normal" lang="en">{k ? counts[k] : total}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {groups.map((k) => (
        <section key={k} aria-labelledby={`found-${k}`} className="mt-10 first-of-type:mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line-strong pb-2">
            <h2 id={`found-${k}`} className="h-sub">{t.groups[k]}</h2>
            <p className="tabular text-[0.9rem] text-ink-mute">{t.count(counts[k])}</p>
          </div>

          {k === "site" && (
            <ul>
              {slice(k, sites).map((s) => (<li key={s.id} className="border-b border-line"><ResultRow site={s} locale={locale} dict={dict} /></li>))}
            </ul>
          )}
          {k === "festival" && (
            <ul>
              {slice(k, festivalRows).map((f) => (<li key={f.id} className="border-b border-line"><FestivalRow festival={f} locale={locale} dict={dict} /></li>))}
            </ul>
          )}
          {k === "deity" && (
            <ul>
              {slice(k, entries.deity).map((e) => (
                <li key={e.slug} className="border-b border-line"><NameRow entry={e} href={`/${locale}/deities/${e.slug}`} locale={locale} dict={dict} icon={<LampMark size={22} />} /></li>
              ))}
            </ul>
          )}
          {k === "district" && (
            <ul>
              {slice(k, entries.district).map((e) => (
                <li key={e.slug} className="border-b border-line"><NameRow entry={e} href={`/${locale}/districts/${e.slug}`} locale={locale} dict={dict} icon={<MapPin size={18} />} /></li>
              ))}
            </ul>
          )}

          {!active && counts[k] > PREVIEW[k] && (
            <p className="mt-3"><MoreLink href={hrefWith({ kind: k })}>{t.seeAll(counts[k], t.groups[k])}</MoreLink></p>
          )}
          {active === "site" && found.length > 0 && (
            <p className="mt-3"><MoreLink href={`/${locale}/temples?q=${encodeURIComponent(q)}`}>{t.filterList}</MoreLink></p>
          )}
        </section>
      ))}

      {active && (
        <Pagination
          page={page}
          pages={pages}
          hrefFor={(p) => hrefWith({ kind: active, page: p })}
          labels={{ nav: u.pagination, previous: u.previous, next: u.next, page: u.page }}
        />
      )}
    </>
  );
}

function ResultsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <div className="skeleton h-14 max-w-[44rem] rounded-[var(--radius-control)]" />
      <div className="mt-10 grid gap-5">
        {Array.from({ length: 5 }, (_, i) => (<div key={i} className="skeleton h-24" />))}
      </div>
    </div>
  );
}

export default async function SearchPage({ searchParams }: PageProps<"/[lang]/search">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return (
    <>
      <PageIntro title={dict.ui.searchPage.title} lead={dict.ui.searchPage.lead} />
      <div className="container-page py-10">
        <Suspense fallback={<ResultsSkeleton label={dict.ui.searchPage.loading} />}>
          <Results searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>
      </div>
    </>
  );
}
