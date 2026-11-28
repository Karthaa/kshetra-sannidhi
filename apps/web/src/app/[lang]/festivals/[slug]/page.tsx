import { CalendarX, Info, Repeat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FestivalList } from "@/components/FestivalList";
import { PageIntro, ShareRow } from "@/components/Section";
import { EvidenceChip } from "@/components/StatusChip";
import { getDictionary } from "@/i18n";
import { getFestivals, getSources } from "@/lib/data";
import { ML_MONTHS, formatDate, localText, otherName, safeHttpUrl, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { absoluteUrl, pageMeta } from "@/lib/meta";

export async function generateStaticParams() {
  const festivals = await getFestivals();
  // Cache Components needs at least one value to build the page shell.
  return festivals.length ? festivals.map((f) => ({ slug: f.slug })) : [{ slug: "not-documented" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/festivals/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const f = (await getFestivals()).find((x) => x.slug === slug);
  if (!f) return { title: dict.common.notFoundTitle };
  const name = localText(f.name_en, f.name_local, locale);
  const place = siteName(f.site, locale).text;
  return pageMeta(locale, `/festivals/${slug}`, { title: `${name}, ${place}`, description: dict.ui.festivalPage.description(name, place) });
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[13rem_1fr]">
      <dt className="text-[0.9rem] font-semibold text-ink-mute">{label}</dt>
      <dd className="min-w-0 text-[1rem] text-ink">{children}</dd>
    </div>
  );
}

/**
 * One festival as one place records it. The page shows only what the record holds:
 * the name, the place, the timing in the source's words, the source and when the entry was added.
 * It never works out a date, and it says plainly what has not been recorded yet.
 */
export default async function FestivalPage({ params }: PageProps<"/[lang]/festivals/[slug]">) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const dict = getDictionary(locale);
  const u = dict.ui.festivalPage;
  const [festivals, sources] = await Promise.all([getFestivals(), getSources()]);
  const f = festivals.find((x) => x.slug === slug);
  if (!f) notFound();

  const name = localText(f.name_en, f.name_local, locale);
  const other = locale === "en" ? (f.name_local.ml ? { text: f.name_local.ml, lang: "ml" } : undefined) : f.name_local.ml ? { text: f.name_en, lang: "en" } : undefined;
  const place = siteName(f.site, locale);
  const placeOther = otherName(f.site, locale);
  const districtName = localText(f.site.district_name_en, f.site.district_name_local, locale);
  const month = ML_MONTHS.find((m) => m.key === f.month);
  const monthName = month ? (locale === "ml" ? month.ml : month.en) : "";
  const source = f.source_id ? sources.find((s) => s.id === f.source_id) : undefined;
  const sourceUrl = safeHttpUrl(source?.url);

  const here = festivals.filter((x) => x.id !== f.id && x.site.slug === f.site.slug);
  const sameName = festivals.filter((x) => x.id !== f.id && x.site.slug !== f.site.slug && x.name_en.toLowerCase() === f.name_en.toLowerCase());
  const sameNameIds = new Set(sameName.map((x) => x.id));
  const sameMonth = f.month ? festivals.filter((x) => x.id !== f.id && x.month === f.month && x.site.slug !== f.site.slug && !sameNameIds.has(x.id)).slice(0, 6) : [];
  const h2 = "h-section";

  return (
    <>
      <PageIntro
        kicker={u.kicker}
        title={name}
        sub={other}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/festivals`, label: dict.festivals.title }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      >
        <p className="measure mt-4 text-[1.06rem] text-ink-soft">
          {u.recordedAt}{" "}
          <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-semibold text-ink" lang={place.lang}>{place.text}</Link>
          {`, ${districtName}`}
        </p>
        {source && <p className="mt-4"><EvidenceChip label="documented" dict={dict} /></p>}
      </PageIntro>

      <div className="container-page grid gap-y-14 py-10 md:py-12">
        <section aria-labelledby="when">
          <h2 id="when" className={h2}>{u.whenTitle}</h2>
          <dl className="mt-5 max-w-[68ch] border-b border-line">
            <Fact label={u.asStated}>
              {f.timing_text ? (
                <span className="flex items-start gap-2">
                  <Repeat size={16} aria-hidden="true" className="mt-[0.3rem] shrink-0 text-accent" />
                  <span lang="en">{f.timing_text}</span>
                </span>
              ) : (
                <span className="text-ink-soft">{u.noTiming}</span>
              )}
            </Fact>
            <Fact label={u.month}>
              {month ? (
                <>
                  <span className="font-display text-[1.08rem]">{monthName}</span>{" "}
                  <span className="text-ink-mute" lang={locale === "ml" ? "en" : "ml"}>{locale === "ml" ? month.en : month.ml}</span>
                  <span className="block text-[0.88rem] text-ink-mute">{u.monthFrom}</span>
                </>
              ) : (
                <span className="text-ink-soft">{u.noMonth}</span>
              )}
            </Fact>
            <Fact label={u.thisYear}>
              <span className="flex items-start gap-2 text-ink-soft">
                <CalendarX size={16} aria-hidden="true" className="mt-[0.3rem] shrink-0 text-ink-mute" />
                <span>{u.noDate}</span>
              </span>
            </Fact>
          </dl>
        </section>

        <section aria-labelledby="where">
          <h2 id="where" className={h2}>{u.whereTitle}</h2>
          <dl className="mt-5 max-w-[68ch] border-b border-line">
            <Fact label={u.place}>
              <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-semibold" lang={place.lang}>{place.text}</Link>
              {placeOther && <span className="block text-[0.92rem] text-ink-mute" lang={placeOther.lang}>{placeOther.text}</span>}
              {f.site.locality && <span className="block text-[0.92rem] text-ink-soft" lang="en">{f.site.locality}</span>}
            </Fact>
            <Fact label={dict.site.district}>
              <Link href={`/${locale}/districts/${f.site.district_slug}`} className="link-quiet">{districtName}</Link>
            </Fact>
            {f.site.deity_slug && f.site.deity_name_en && (
              <Fact label={u.templeDeity}>
                <Link href={`/${locale}/deities/${f.site.deity_slug}`} className="link-quiet">{localText(f.site.deity_name_en, f.site.deity_name_local, locale)}</Link>
              </Fact>
            )}
          </dl>
        </section>

        <section aria-labelledby="source">
          <h2 id="source" className={h2}>{u.sourceTitle}</h2>
          {source ? (
            <div className="mt-5 grid max-w-[68ch] grid-cols-[5.5rem_1fr] gap-3 border-y border-line py-3 text-[0.96rem]">
              <span className="pt-0.5 font-mono text-[0.76rem] text-ink-mute" lang="en">{source.code}</span>
              <span lang="en" className="min-w-0 [overflow-wrap:anywhere]">
                {sourceUrl ? (
                  <a href={sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet font-semibold">{source.title}</a>
                ) : (
                  <span className="font-semibold">{source.title}</span>
                )}
                {source.publisher ? <span className="text-ink-mute">, {source.publisher}</span> : null}
                <span className="block text-[0.86rem] text-ink-mute" lang={locale}>{dict.sources.reliability}: {dict.sources.reliabilityLabels[source.reliability]}</span>
              </span>
            </div>
          ) : (
            <p className="mt-4 max-w-[68ch] text-ink-soft">{u.noSource}</p>
          )}
          <p className="mt-3 max-w-[68ch] text-[0.9rem] text-ink-mute">{dict.ui.evidence.documented.body}</p>
          <p className="mt-2 text-[0.9rem] text-ink-mute">{u.added}: {formatDate(f.created_at, locale)}</p>
        </section>

        <section aria-labelledby="gaps">
          <h2 id="gaps" className={h2}>{u.gapsTitle}</h2>
          <p className="mt-4 flex max-w-[68ch] items-start gap-2.5 rounded-[var(--radius-control)] border border-dashed border-line-strong px-4 py-3 text-[0.96rem] text-ink-soft">
            <Info size={17} aria-hidden="true" className="mt-[0.2rem] shrink-0 text-ink-mute" />
            {u.gapsBody}
          </p>
          <p className="mt-4"><Link href={`/${locale}/contribute?site=${f.site.slug}`} className="btn btn-secondary">{u.contribute}</Link></p>
        </section>

        {here.length > 0 && (
          <section aria-labelledby="more-here">
            <h2 id="more-here" className={h2}>{u.moreHere}</h2>
            <div className="mt-4"><FestivalList items={here} locale={locale} dict={dict} showPlace={false} columns={false} /></div>
          </section>
        )}

        {sameName.length > 0 && (
          <section aria-labelledby="same-name">
            <h2 id="same-name" className={h2}>{u.sameName}</h2>
            <p className="measure mt-2.5 text-ink-soft">{u.sameNameNote}</p>
            <div className="mt-4"><FestivalList items={sameName} locale={locale} dict={dict} /></div>
          </section>
        )}

        {sameMonth.length > 0 && (
          <section aria-labelledby="same-month">
            <h2 id="same-month" className={h2}>{u.sameMonth(monthName)}</h2>
            <div className="mt-4"><FestivalList items={sameMonth} locale={locale} dict={dict} /></div>
          </section>
        )}

        <ShareRow title={`${name}, ${place.text}`} url={absoluteUrl(locale, `/festivals/${f.slug}`)} dict={dict} />

        <p><Link href={`/${locale}/festivals`} className="link-quiet font-semibold">{u.allFestivals}</Link></p>
      </div>
    </>
  );
}
