import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageIntro } from "@/components/Section";
import { CardGrid, TempleCard } from "@/components/TempleCard";
import { SearchIcon } from "@/components/icons";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { collectionKeys, inCollection, isCollectionKey } from "@/lib/collections";
import { getCoverage, getDeityFacets, searchSites } from "@/lib/data";
import { localText } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import type { SiteType } from "@/lib/types";

const TYPES: SiteType[] = ["temple", "temple_complex", "kavu", "shrine", "cave_temple"];

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.discover.title, description: dict.discover.lead, alternates: languageAlternates("/temples") };
}

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().slice(0, 120) || undefined;
}

async function Results({ searchParams, locale, dict }: { searchParams: PageProps<"/[lang]/temples">["searchParams"]; locale: Locale; dict: Dictionary }) {
  const sp = await searchParams;
  const q = first(sp.q);
  const district = first(sp.district);
  const type = first(sp.type);
  const deity = first(sp.deity);
  const collectionParam = first(sp.collection);
  const collection = isCollectionKey(collectionParam) ? collectionParam : undefined;

  const [found, coverage, deities] = await Promise.all([searchSites({ q, district, type, deity }), getCoverage(), getDeityFacets()]);
  const sites = collection ? found.filter((s) => inCollection(collection, s)) : found;
  const filtered = Boolean(q || district || type || deity || collection);

  return (
    <>
      <form action={`/${locale}/temples`} method="get" role="search" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card md:p-5">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_auto] lg:items-end">
          <label className="block">
            <span className="mb-1 block text-[0.85rem] font-semibold text-ink-soft">{dict.discover.query}</span>
            <span className="relative block">
              <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
              <input type="search" name="q" defaultValue={q} placeholder={dict.home.searchPlaceholder} autoComplete="off" enterKeyHint="search" className="field pl-10" />
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.85rem] font-semibold text-ink-soft">{dict.discover.district}</span>
            <select name="district" defaultValue={district ?? ""} className="field">
              <option value="">{dict.discover.any}</option>
              {coverage.map((d) => (
                <option key={d.district_slug} value={d.district_slug}>{localText(d.district_name_en, d.district_name_local, locale)}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.85rem] font-semibold text-ink-soft">{dict.discover.type}</span>
            <select name="type" defaultValue={type ?? ""} className="field">
              <option value="">{dict.discover.any}</option>
              {TYPES.map((t) => (<option key={t} value={t}>{dict.siteTypes[t]}</option>))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.85rem] font-semibold text-ink-soft">{dict.discover.deity}</span>
            <select name="deity" defaultValue={deity ?? ""} className="field">
              <option value="">{dict.discover.any}</option>
              {deities.map((d) => (<option key={d.slug} value={d.slug}>{localText(d.name_en, d.name_local, locale)}</option>))}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary flex-1 lg:flex-none">{dict.discover.apply}</button>
            {filtered && <Link href={`/${locale}/temples`} className="btn btn-ghost">{dict.discover.clear}</Link>}
          </div>
        </div>
        {collection && <input type="hidden" name="collection" value={collection} />}
      </form>

      <div className="mt-5 flex flex-wrap items-center gap-2" aria-label={dict.home.collectionsTitle}>
        {collectionKeys.map((k) => {
          const active = k === collection;
          return (
            <Link
              key={k}
              href={active ? `/${locale}/temples` : `/${locale}/temples?collection=${k}`}
              aria-current={active ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-[0.85rem] font-medium no-underline transition-colors ${active ? "border-laterite bg-laterite text-white" : "border-line-strong bg-surface text-ink-soft hover:border-laterite hover:text-laterite-deep"}`}
            >
              {dict.collections[k].title}
            </Link>
          );
        })}
      </div>

      <p className="mt-7 text-[0.95rem] font-semibold text-ink-soft" role="status">{dict.discover.results(sites.length)}</p>

      {sites.length > 0 ? (
        <div className="mt-4">
          <CardGrid>
            {sites.map((s) => (<TempleCard key={s.id} site={s} locale={locale} dict={dict} />))}
          </CardGrid>
        </div>
      ) : (
        <div className="mt-4 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-paper-deep/40 p-10 text-center">
          <h2 className="text-[1.4rem]">{dict.discover.none}</h2>
          <p className="mx-auto mt-2 max-w-md text-ink-soft">{dict.discover.noneHint}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href={`/${locale}/temples`} className="btn btn-ghost">{dict.discover.clear}</Link>
            <Link href={`/${locale}/contribute`} className="btn btn-primary">{dict.home.contributeButton}</Link>
          </div>
        </div>
      )}
    </>
  );
}

function ResultsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <div className="h-[5.5rem] animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (<div key={i} className="h-72 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />))}
      </div>
    </div>
  );
}

export default async function TemplesPage({ searchParams }: PageProps<"/[lang]/temples">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return (
    <>
      <PageIntro eyebrow={dict.home.eyebrow} title={dict.discover.title} lead={dict.discover.lead} />
      <div className="container-page py-10">
        <Suspense fallback={<ResultsSkeleton label={dict.discover.loading} />}>
          <Results searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>
      </div>
    </>
  );
}
