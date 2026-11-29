import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarMethod } from "@/components/calendar/CalendarMethod";
import { PirannalFinder } from "@/components/calendar/PirannalFinder";
import { PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { calendarStrings } from "@/i18n/calendar";
import type { Locale } from "@/i18n/config";
import { PLACE_CODES, place, todayIst } from "@/lib/calendar";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import { MALAYALAM_MONTHS, NAKSHATRAS } from "@panchangam";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = calendarStrings(locale);
  return pageMeta(locale, "/calendar/pirannal", { title: t.pirannal.title, description: t.pirannal.lead });
}

async function Finder({ locale }: { locale: Locale }) {
  const today = await todayIst();
  const places = PLACE_CODES.map((c) => ({ code: c, name: locale === "ml" ? place(c).nameMl : place(c).nameEn }));
  return (
    <PirannalFinder
      locale={locale}
      today={today}
      places={places}
      stars={NAKSHATRAS.map((n) => ({ en: n.en, ml: n.ml }))}
      months={MALAYALAM_MONTHS.map((m) => ({ en: m.en, ml: m.ml }))}
    />
  );
}

export default async function PirannalPage() {
  const locale = await getLocale();
  const t = calendarStrings(locale);
  const dict = getDictionary(locale);
  return (
    <>
      <PageIntro
        title={t.pirannal.title}
        lead={t.pirannal.lead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/calendar`, label: t.title }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-10 md:py-12">
        <Suspense fallback={<p className="text-ink-mute" role="status">{t.loading}</p>}>
          <Finder locale={locale} />
        </Suspense>
        <CalendarMethod t={t} code="thrissur" locale={locale} />
      </div>
    </>
  );
}
