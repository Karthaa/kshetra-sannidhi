import { ExternalLink, PencilLine, Search, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/Pagination";
import { EmptyState, PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { listedStrings } from "@/i18n/listed";
import { getCoverage, getSiteCards } from "@/lib/data";
import { formatDate, formatNumber, localText, siteName } from "@/lib/format";
import { listedMeta, listedName, osmUrl, searchListed } from "@/lib/listed";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

const PAGE_SIZE = 25;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = listedStrings(locale);
  return pageMeta(locale, "/listed", { title: t.title, description: t.lead(formatNumber(listedMeta.counts.listed)) });
}

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().slice(0, 120) || undefined;
}

async function Results({ searchParams, locale }: { searchParams: PageProps<"/[lang]/listed">["searchParams"]; locale: Locale }) {
  const t = listedStrings(locale);
  const sp = await searchParams;
  const coverage = await getCoverage();
  const q = first(sp.q);
  const districtParam = first(sp.district);
  const district = coverage.some((d) => d.district_slug === districtParam) ? districtParam : undefined;
  const districtName = new Map(coverage.map((d) => [d.district_slug, localText(d.district_name_en, d.district_name_local, locale)]));

  const found = searchListed({ q, district });
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1));
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hrefWith = (changes: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, district, ...changes })) if (v) params.set(k, v);
    const qs = params.toString();
    return `/${locale}/listed${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <form action={`/${locale}/listed`} method="get" role="search" aria-label={t.title} className="rounded-[var(--radius-panel)] border border-line bg-surface p-4 shadow-card md:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end">
          <label className="block min-w-0">
            <span className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{t.search}</span>
            <span className="relative block">
              <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
              <input type="search" name="q" defaultValue={q} placeholder={t.searchPlaceholder} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" className="field pl-10" />
            </span>
          </label>
          <div>
            <label htmlFor="listed-district" className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{t.district}</label>
            <select id="listed-district" name="district" defaultValue={district ?? ""} className="field">
              <option value="">{t.any}</option>
              {coverage.map((d) => (<option key={d.district_slug} value={d.district_slug}>{districtName.get(d.district_slug)}</option>))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary flex-1">{t.submit}</button>
            {(q || district) && <Link href={`/${locale}/listed`} className="btn btn-secondary flex-1">{t.clear}</Link>}
          </div>
        </div>
      </form>

      <p className="tabular mt-6 text-[0.95rem] font-semibold text-ink-soft" role="status">
        {t.results(formatNumber(found.length))}
        {found.length > PAGE_SIZE && (
          <span className="font-normal text-ink-mute">. {t.showing(formatNumber((page - 1) * PAGE_SIZE + 1), formatNumber(Math.min(page * PAGE_SIZE, found.length)), formatNumber(found.length))}</span>
        )}
      </p>

      {shown.length > 0 ? (
        <>
          <ul className="mt-3 border-b border-line">
            {shown.map((p) => {
              const name = listedName(p, locale);
              return (
                <li key={p.id} className="grid gap-x-6 gap-y-2 border-t border-line py-4 first:border-t-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="font-display text-[1.12rem] leading-snug [overflow-wrap:anywhere]" lang={name.lang}>{name.text}</p>
                    {name.other && <p className="text-[0.92rem] text-ink-soft" lang={name.other.lang}>{name.other.text}</p>}
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.86rem] text-ink-mute">
                      <span>{t.inDistrict(districtName.get(p.d) ?? p.d)}</span>
                      <span className="inline-flex items-center rounded-full border border-line-strong px-2 py-px text-[0.78rem] font-semibold text-ink-soft">{t.chip}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/${locale}/contribute?listed=${p.id}`} className="btn btn-secondary btn-sm"><PencilLine size={16} aria-hidden="true" />{t.add}</Link>
                    <a href={osmUrl(p.id)} target="_blank" rel="noopener noreferrer" className="btn btn-quiet btn-sm">
                      <ExternalLink size={15} aria-hidden="true" />
                      {t.osmShort}
                      <span className="sr-only">: {name.text} ({t.external})</span>
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination
            page={page}
            pages={pages}
            hrefFor={(n) => hrefWith({ page: n > 1 ? String(n) : undefined })}
            labels={{ nav: t.pagination, previous: getDictionary(locale).ui.list.previous, next: getDictionary(locale).ui.list.next, page: getDictionary(locale).ui.list.page }}
          />
        </>
      ) : (
        <div className="mt-5">
          <EmptyState title={t.none} body={t.noneHint} icon={<SearchX size={26} aria-hidden="true" />}>
            <Link href={`/${locale}/listed`} className="btn btn-primary">{t.clear}</Link>
          </EmptyState>
        </div>
      )}
    </>
  );
}

/** How the list was made, and the places it found that already have a record here. */
async function About({ locale }: { locale: Locale }) {
  const t = listedStrings(locale);
  const cards = await getSiteCards();
  const bySlug = new Map(cards.map((c) => [c.slug, c]));
  const documented = [...new Set(listedMeta.documented_here.map((m) => m.slug))].map((s) => bySlug.get(s)).filter((c) => c != null);
  const c = listedMeta.counts;
  const n = (x: number) => formatNumber(x);
  return (
    <div className="mt-14 grid gap-x-14 gap-y-10 lg:grid-cols-2">
      <section aria-labelledby="listed-how">
        <h2 id="listed-how" className="h-sub">{t.how}</h2>
        <ul className="mt-3 max-w-[68ch] list-disc space-y-1.5 pl-5 text-[0.96rem] text-ink-soft marker:text-accent-bright">
          {t.howRows({ elements: n(c.elements), noName: n(c.no_name), generic: n(c.generic_name), duplicates: n(c.duplicates), documented: n(c.documented_here), listed: n(c.listed), fetched: formatDate(listedMeta.fetched_on, locale) }).map((row) => (<li key={row}>{row}</li>))}
        </ul>
        <p className="mt-3 text-[0.92rem] text-ink-mute">{t.nameNote}</p>
      </section>
      {documented.length > 0 && (
        <section aria-labelledby="listed-documented">
          <h2 id="listed-documented" className="h-sub">{t.documentedTitle}</h2>
          <p className="mt-1.5 text-[0.95rem] text-ink-soft">{t.documentedLead}</p>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.95rem]">
            {documented.map((s) => {
              const name = siteName(s, locale);
              return <li key={s.slug}><Link href={`/${locale}/temples/${s.slug}`} className="link-quiet font-semibold" lang={name.lang}>{name.text}</Link></li>;
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export default async function ListedPage({ searchParams }: PageProps<"/[lang]/listed">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const t = listedStrings(locale);
  return (
    <>
      <PageIntro
        title={t.title}
        lead={t.lead(formatNumber(listedMeta.counts.listed))}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/explore`, label: dict.ui.nav.explore }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-10">
        <Suspense fallback={<div className="skeleton h-[40rem]" role="status" aria-label={dict.common.loading} />}>
          <Results searchParams={searchParams} locale={locale} />
        </Suspense>
        <Suspense fallback={null}>
          <About locale={locale} />
        </Suspense>
        <p className="mt-12 border-t border-line pt-5 text-[0.9rem] text-ink-mute">
          {t.credit}{" "}
          <a href={listedMeta.licence_url} target="_blank" rel="noopener noreferrer" className="link-quiet font-semibold">{t.creditLink}<span className="sr-only"> ({t.external})</span></a>
        </p>
      </div>
    </>
  );
}
