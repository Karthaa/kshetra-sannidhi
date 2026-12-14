import type { Metadata } from "next";
import { DeskApp } from "@/components/desk/DeskApp";
import { ReadOnlyNotice } from "@/components/ReadOnlyNotice";
import { PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { deskStrings } from "@/i18n/desk";
import { getLocale } from "@/lib/locale";
import { isReadOnlyCopy } from "@/lib/snapshot";

// The editor's desk. This page is the same for everyone and holds nothing private: it is
// a frame, and what a signed-in member of staff sees is fetched after it loads.
//
// It is never offered to search engines: the page says so itself, and it is left out of
// the sitemap. It is deliberately not named in robots.txt, because a crawler that is told
// not to fetch a page never reads that page's own "do not index".

export async function generateMetadata(): Promise<Metadata> {
  const t = deskStrings(await getLocale());
  return { title: t.title, robots: { index: false, follow: false } };
}

export default async function DeskPage() {
  const locale = await getLocale();
  const t = deskStrings(locale);
  const topics = Object.fromEntries(Object.entries(getDictionary(locale).ui.contribute.topics).map(([key, value]) => [key, value.title]));
  return (
    <>
      <PageIntro title={t.title} lead={t.lead} />
      <div className="container-page py-10 md:py-12">
        {isReadOnlyCopy() ? (
          <ReadOnlyNotice locale={locale} />
        ) : (
          <>
            <DeskApp locale={locale} t={t} topics={topics} />
            <noscript>
              <p className="mt-6 text-ink-soft">{t.needsScript}</p>
            </noscript>
          </>
        )}
      </div>
    </>
  );
}
