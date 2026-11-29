import { ChevronDown, Search, SearchX, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/Pagination";
import { ResultRow } from "@/components/RecordCard";
import { EmptyState, PageIntro } from "@/components/Section";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { collectionKeys, inCollection, isCollectionKey } from "@/lib/collections";
import { getCoverage, getDeityFacets, searchSites } from "@/lib/data";
import { listedStrings } from "@/i18n/listed";
import { formatNumber, localText, siteName } from "@/lib/format";
import { listedMeta } from "@/lib/listed";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import type { SiteCard, SiteType } from "@/lib/types";

const TYPES: SiteType[] = ["temple", "temple_complex", "kavu", "shrine", "cave_temple"];
const SORTS = ["relevance", "name", "district", "sources"] as const;
type Sort = (typeof SORTS)[number];
const PAGE_SIZE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/temples", { title: dict.discover.title, description: dict.discover.lead });
}

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().slice(0, 120) || undefined;
}

function sortSites(sites: SiteCard[], sort: Sort, locale: Locale): SiteCard[] {
  if (sort === "relevance") return sites;
  const name = (s: SiteCard) => siteName(s, locale).text;
  const byName = (a: SiteCard, b: SiteCard) => name(a).localeCompare(name(b), locale);
  const out = [...sites];
  if (sort === "name") out.sort(byName);
  else if (sort === "district") out.sort((a, b) => a.district_sort - b.district_sort || byName(a, b));
  else out.sort((a, b) => b.source_count - a.source_count || b.claim_count - a.claim_count || byName(a, b));
  return out;
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{children}</span>;
}

async function Results({ searchParams, locale, dict }: { searchParams: PageProps<"/[lang]/temples">["searchParams"]; locale: Locale; dict: Dictionary }) {
  const sp = await searchParams;
  const u = dict.ui.list;
  const q = first(sp.q);
  const district = first(sp.district);
  const type = first(sp.type);
  const deity = first(sp.deity);
  const collectionParam = first(sp.collection);
  const collection = isCollectionKey(collectionParam) ? collectionParam : undefined;
  const sortParam = first(sp.sort);
  const sort: Sort = (SORTS as readonly string[]).includes(sortParam ?? "") ? (sortParam as Sort) : "relevance";

  const [found, coverage, deities] = await Promise.all([searchSites({ q, district, type, deity }), getCoverage(), getDeityFacets()]);
  const sites = sortSites(collection ? found.filter((s) => inCollection(collection, s)) : found, sort, locale);
  const filtered = Boolean(q || district || type || deity || collection);
  const activeFilters = [district, type, deity, sort === "relevance" ? undefined : sort].filter(Boolean).length;

  const pages = Math.max(1, Math.ceil(sites.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1));
  const shown = sites.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Every link on this page carries the current filters, so the address always describes what is on screen.
  const hrefWith = (changes: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const state: Record<string, string | undefined> = { q, district, type, deity, collection, sort: sort === "relevance" ? undefined : sort, ...changes };
    for (const [k, v] of Object.entries(state)) if (v) params.set(k, v);
    const qs = params.toString();
    return `/${locale}/temples${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      {/* Simple search first. District, kind, deity and order open on request, and stay open while any of them is set. */}
      <form action={`/${locale}/temples`} method="get" role="search" aria-label={u.filters} className="rounded-[var(--radius-panel)] border border-line bg-surface p-4 shadow-card md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block min-w-0 flex-1">
            <FieldLabel>{dict.discover.query}</FieldLabel>
            <span className="relative block">
              <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
              <input type="search" name="q" defaultValue={q} placeholder={dict.home.searchPlaceholder} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" className="field pl-10" />
            </span>
          </label>
          <button type="submit" className="btn btn-primary">{dict.ui.search.submit}</button>
        </div>
        <details className="group/f mt-3 border-t border-line" open={activeFilters > 0}>
          <summary className="inline-flex min-h-12 items-center gap-2 rounded-md text-[0.95rem] font-semibold text-brand hover:text-brand-deep">
            <SlidersHorizontal size={17} aria-hidden="true" />
            {u.filters}
            {activeFilters > 0 && <span className="tabular rounded-full bg-brand px-2 text-[0.78rem] leading-5 text-white" lang="en">{activeFilters}</span>}
            <ChevronDown size={16} aria-hidden="true" className="transition-transform duration-[var(--duration-base)] group-open/f:rotate-180" />
          </summary>
          <div className="grid gap-3 pb-1 pt-1 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="filter-district" className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{dict.discover.district}</label>
              <select id="filter-district" name="district" defaultValue={district ?? ""} className="field">
                <option value="">{dict.discover.any}</option>
                {coverage.map((d) => (
                  <option key={d.district_slug} value={d.district_slug}>{localText(d.district_name_en, d.district_name_local, locale)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-type" className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{dict.discover.type}</label>
              <select id="filter-type" name="type" defaultValue={type ?? ""} className="field">
                <option value="">{dict.discover.any}</option>
                {TYPES.map((t) => (<option key={t} value={t}>{dict.siteTypes[t]}</option>))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-deity" className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{dict.discover.deity}</label>
              <select id="filter-deity" name="deity" defaultValue={deity ?? ""} className="field">
                <option value="">{dict.discover.any}</option>
                {deities.map((d) => (<option key={d.slug} value={d.slug}>{localText(d.name_en, d.name_local, locale)}</option>))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-sort" className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{u.sort}</label>
              <select id="filter-sort" name="sort" defaultValue={sort} className="field">
                <option value="relevance">{u.sortRelevance}</option>
                <option value="name">{u.sortName}</option>
                <option value="district">{u.sortDistrict}</option>
                <option value="sources">{u.sortSources}</option>
              </select>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {filtered && <Link href={`/${locale}/temples`} className="btn btn-secondary flex-1 sm:flex-none">{dict.discover.clear}</Link>}
            <button type="submit" className="btn btn-primary flex-1 sm:flex-none">{dict.discover.apply}</button>
          </div>
        </details>
        {collection && <input type="hidden" name="collection" value={collection} />}
      </form>

      <nav aria-label={u.kinds} className="mt-6 border-b border-line">
        <ul className="no-scrollbar strip-fade -mb-px flex gap-1 overflow-x-auto">
          {[undefined, ...collectionKeys].map((k) => {
            const active = k === collection;
            return (
              <li key={k ?? "all"} className="shrink-0">
                <Link
                  href={hrefWith({ collection: k, page: undefined })}
                  aria-current={active ? "true" : undefined}
                  className={`inline-flex h-12 items-center whitespace-nowrap border-b-2 px-3 text-[0.95rem] font-semibold no-underline transition-colors duration-[var(--duration-fast)] ${active ? "border-accent-bright text-brand" : "border-transparent text-ink-mute hover:text-ink"}`}
                >
                  {k ? dict.collections[k].title : u.allKinds}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="tabular mt-6 text-[0.95rem] font-semibold text-ink-soft" role="status">
        {dict.discover.results(sites.length)}
        {sites.length > PAGE_SIZE && <span className="font-normal text-ink-mute">. {u.showing((page - 1) * PAGE_SIZE + 1, Math.min(page * PAGE_SIZE, sites.length), sites.length)}</span>}
      </p>

      {shown.length > 0 ? (
        <>
          <ul className="mt-3 border-b border-line">
            {shown.map((s) => (<li key={s.id} className="border-t border-line first:border-t-0"><ResultRow site={s} locale={locale} dict={dict} /></li>))}
          </ul>
          <Pagination
            page={page}
            pages={pages}
            hrefFor={(p) => hrefWith({ page: p > 1 ? String(p) : undefined })}
            labels={{ nav: u.pagination, previous: u.previous, next: u.next, page: u.page }}
          />
          <ListedNote locale={locale} q={q} district={district} />
        </>
      ) : (
        <div className="mt-5">
          <EmptyState title={dict.discover.none} body={dict.discover.noneHint} icon={<SearchX size={26} aria-hidden="true" />}>
            <Link href={`/${locale}/temples`} className="btn btn-primary">{u.tryAll}</Link>
            <Link href={`/${locale}/districts`} className="btn btn-secondary">{u.tryDistricts}</Link>
            <Link href={`/${locale}/deities`} className="btn btn-secondary">{u.tryDeities}</Link>
            <Link href={`/${locale}/contribute?topic=new_site`} className="btn btn-quiet">{dict.home.contributeButton}</Link>
          </EmptyState>
          <ListedNote locale={locale} q={q} district={district} />
        </div>
      )}
    </>
  );
}

/** Points to the places OpenStreetMap lists that are not documented here, carrying the search across. */
function ListedNote({ locale, q, district }: { locale: Locale; q?: string; district?: string }) {
  const t = listedStrings(locale);
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (district) params.set("district", district);
  const qs = params.toString();
  return (
    <p className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-card)] border border-line bg-sunken/50 px-5 py-4 text-[0.96rem] text-ink-soft">
      {t.templesNote(formatNumber(listedMeta.counts.listed))}
      <Link href={`/${locale}/listed${qs ? `?${qs}` : ""}`} className="link-quiet font-semibold">{t.districtLink}</Link>
    </p>
  );
}

function ResultsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <div className="skeleton h-[9.5rem] rounded-[var(--radius-panel)]" />
      <div className="skeleton mt-6 h-12 rounded-none bg-transparent" />
      <div className="mt-10 grid gap-5">
        {Array.from({ length: 6 }, (_, i) => (<div key={i} className="skeleton h-28" />))}
      </div>
    </div>
  );
}

export default async function TemplesPage({ searchParams }: PageProps<"/[lang]/temples">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return (
    <>
      <PageIntro title={dict.discover.title} lead={dict.discover.lead} />
      <div className="container-page py-10">
        <Suspense fallback={<ResultsSkeleton label={dict.discover.loading} />}>
          <Results searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>
      </div>
    </>
  );
}
