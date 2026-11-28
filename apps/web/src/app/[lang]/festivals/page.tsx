import { CalendarCheck, Repeat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FestivalList } from "@/components/FestivalList";
import { MonthStrip } from "@/components/MonthStrip";
import { EmptyState, PageIntro } from "@/components/Section";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { approximateMalayalamMonth, getFestivals } from "@/lib/data";
import { ML_MONTHS, localText } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import type { FestivalListing } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/festivals", { title: dict.festivals.title, description: dict.festivals.lead });
}

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().slice(0, 60) || undefined;
}

async function Listing({ searchParams, locale, dict }: { searchParams: PageProps<"/[lang]/festivals">["searchParams"]; locale: Locale; dict: Dictionary }) {
  const [sp, all, current] = await Promise.all([searchParams, getFestivals(), approximateMalayalamMonth()]);
  const u = dict.ui.festivals;

  // Only districts that have a recorded festival are offered, each with its own count.
  const districts = new Map<string, { name: string; sort: number; n: number }>();
  for (const f of all) {
    const d = districts.get(f.site.district_slug) ?? { name: localText(f.site.district_name_en, f.site.district_name_local, locale), sort: f.site.district_sort, n: 0 };
    d.n += 1;
    districts.set(f.site.district_slug, d);
  }
  const options = [...districts.entries()].sort((a, b) => a[1].sort - b[1].sort);
  const asked = first(sp.district);
  const district = asked && districts.has(asked) ? asked : undefined;
  const festivals = district ? all.filter((f) => f.site.district_slug === district) : all;

  const byMonth = new Map<string, FestivalListing[]>();
  const rest: FestivalListing[] = [];
  for (const f of festivals) {
    if (f.month) byMonth.set(f.month, [...(byMonth.get(f.month) ?? []), f]);
    else rest.push(f);
  }
  const months = ML_MONTHS.filter((m) => byMonth.has(m.key));
  const counts = new Map([...byMonth.entries()].map(([k, v]) => [k, v.length]));

  if (all.length === 0) return <EmptyState title={dict.festivals.none} />;

  return (
    <>
      <form action={`/${locale}/festivals`} method="get" aria-label={u.filterLabel} className="flex flex-wrap items-end gap-3 rounded-[var(--radius-panel)] border border-line bg-surface p-4 shadow-card md:p-5">
        <div className="min-w-0 flex-1 sm:max-w-xs">
          <label htmlFor="festival-district" className="mb-1 block text-[0.86rem] font-semibold text-ink-soft">{dict.discover.district}</label>
          <select id="festival-district" name="district" defaultValue={district ?? ""} className="field">
            <option value="">{u.allDistricts} ({all.length})</option>
            {options.map(([slug, d]) => (
              <option key={slug} value={slug}>{d.name} ({d.n})</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">{u.show}</button>
        {district && <Link href={`/${locale}/festivals`} className="btn btn-secondary">{u.allDistricts}</Link>}
      </form>
      <p className="mt-4 text-[0.95rem] text-ink-soft" role="status">
        {district ? u.inDistrict(festivals.length, districts.get(district)!.name) : u.countIn(festivals.length)}
        {asked && !district ? <span className="block text-ink-mute">{u.noneInDistrict}</span> : null}
      </p>

      <section aria-labelledby="timing" className="mt-10 grid gap-x-14 gap-y-4 lg:grid-cols-[0.6fr_1.4fr]">
        <h2 id="timing" className="h-sub">{u.statusTitle}</h2>
        <dl className="border-b border-line">
          <div className="grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[13rem_1fr]">
            <dt className="flex items-center gap-2 font-semibold"><Repeat size={16} aria-hidden="true" className="text-accent" />{u.recurring}</dt>
            <dd className="text-[0.96rem] text-ink-soft">{u.recurringBody}</dd>
          </div>
          <div className="grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[13rem_1fr]">
            <dt className="flex items-center gap-2 font-semibold text-ink-mute"><CalendarCheck size={16} aria-hidden="true" />{u.confirmed}</dt>
            <dd className="text-[0.96rem] text-ink-soft">{u.confirmedBody}</dd>
          </div>
        </dl>
      </section>

      {months.length > 0 && (
        <section aria-labelledby="by-month" className="mt-14">
          <h2 id="by-month" className="h-section">{dict.festivals.byMonth}</h2>
          <p className="measure mt-2.5 text-ink-soft">{dict.festivals.monthNote}</p>
          <div className="mt-6">
            <MonthStrip counts={counts} current={current} locale={locale} dict={dict} hrefBase="" />
            <p className="mt-3 text-[0.86rem] text-ink-mute">{dict.ui.home.monthNote}</p>
          </div>
          {months.map((m) => (
            <div key={m.key} id={m.key} className="mt-12 scroll-mt-24">
              <h3 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[1.45rem]">
                <span>{locale === "ml" ? m.ml : m.en}</span>
                <span className="text-[1.05rem] text-ink-mute" lang={locale === "ml" ? "en" : "ml"}>{locale === "ml" ? m.en : m.ml}</span>
                <span className="tabular ml-auto font-sans text-[0.88rem] font-normal text-ink-mute">{u.countIn(byMonth.get(m.key)!.length)}</span>
              </h3>
              <FestivalList items={byMonth.get(m.key)!} locale={locale} dict={dict} level="h4" />
            </div>
          ))}
        </section>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="other-timing" className="mt-16">
          <h2 id="other-timing" className="h-section">{dict.festivals.otherTiming}</h2>
          <p className="measure mb-5 mt-2.5 text-ink-soft">{u.otherTimingNote}</p>
          <FestivalList items={rest} locale={locale} dict={dict} />
        </section>
      )}
    </>
  );
}

export default async function FestivalsPage({ searchParams }: PageProps<"/[lang]/festivals">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return (
    <>
      <PageIntro title={dict.festivals.title} lead={dict.festivals.lead} />
      <div className="container-page py-10 md:py-12">
        <Suspense fallback={<p className="text-ink-mute" role="status">{dict.discover.loading}</p>}>
          <Listing searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>
      </div>
    </>
  );
}
