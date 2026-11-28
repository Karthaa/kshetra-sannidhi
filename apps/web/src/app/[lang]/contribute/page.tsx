import type { Metadata } from "next";
import { Suspense } from "react";
import { ContributeForm } from "@/components/ContributeForm";
import { PageIntro } from "@/components/Section";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { getSiteCards } from "@/lib/data";
import { localText, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.contribute.title, description: dict.contribute.lead, alternates: languageAlternates("/contribute") };
}

async function siteOptions(locale: Locale) {
  const cards = await getSiteCards();
  return cards
    .map((c) => ({ id: c.id, slug: c.slug, label: `${siteName(c, locale).text}, ${localText(c.district_name_en, c.district_name_local, locale)}` }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

async function FormWithSelection({ searchParams, locale, dict }: { searchParams: PageProps<"/[lang]/contribute">["searchParams"]; locale: Locale; dict: Dictionary }) {
  const [sp, sites] = await Promise.all([searchParams, siteOptions(locale)]);
  const slug = Array.isArray(sp.site) ? sp.site[0] : sp.site;
  const selected = slug ? sites.find((s) => s.slug === slug)?.id : undefined;
  return <ContributeForm locale={locale} t={dict.contribute} sites={sites.map(({ id, label }) => ({ id, label }))} defaultSiteId={selected} />;
}

export default async function ContributePage({ searchParams }: PageProps<"/[lang]/contribute">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return (
    <>
      <PageIntro eyebrow={dict.nav.contribute} title={dict.contribute.title} lead={dict.contribute.lead} />
      <div className="container-page max-w-3xl py-10">
        <Suspense fallback={<div className="h-[36rem] animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" role="status" aria-label={dict.common.loading} />}>
          <FormWithSelection searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>
      </div>
    </>
  );
}
