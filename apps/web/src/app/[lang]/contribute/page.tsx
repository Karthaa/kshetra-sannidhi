import type { Metadata } from "next";
import { Suspense } from "react";
import { ContributeForm, type ContributeStrings } from "@/components/ContributeForm";
import { PageIntro } from "@/components/Section";
import { getDictionary, type Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { isTopic } from "@/lib/contribute";
import { getSiteCards } from "@/lib/data";
import { localText, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/contribute", { title: dict.contribute.title, description: dict.contribute.lead });
}

async function siteOptions(locale: Locale) {
  const cards = await getSiteCards();
  return cards
    .map((c) => ({ id: c.id, slug: c.slug, label: `${siteName(c, locale).text}, ${localText(c.district_name_en, c.district_name_local, locale)}` }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

function strings(dict: Dictionary): ContributeStrings {
  const c = dict.contribute;
  const u = dict.ui.contribute;
  return {
    topicLabel: u.topicLabel,
    topics: u.topics,
    hints: { new_site: u.newSiteHint, source: u.sourceHint, outdated: u.outdatedHint, history: u.historyHint, ritual: u.ritualHint, story: u.storyHint },
    imageNote: u.imageNote,
    imageRights: u.imageRights,
    site: c.site,
    siteNone: c.siteNone,
    subject: c.subject,
    message: c.message,
    messageHint: c.messageHint,
    evidenceUrl: c.evidenceUrl,
    evidenceNote: c.evidenceNote,
    name: c.name,
    email: c.email,
    privacy: c.privacy,
    submit: c.submit,
    sending: c.sending,
    thanksTitle: c.thanksTitle,
    thanksBody: c.thanksBody,
    referenceLabel: u.referenceLabel,
    referenceNote: u.referenceNote,
    reviewNote: u.reviewNote,
    copy: { copy: dict.ui.support.copy, copied: dict.ui.support.copied, failed: dict.ui.support.copyFailed, name: u.copyReference },
    another: c.another,
    errors: { generic: c.errorGeneric, message: c.errorMessage, url: c.errorUrl, email: c.errorEmail, rights: u.errorRights, busy: u.errorBusy },
  };
}

async function FormWithSelection({ searchParams, locale, dict }: { searchParams: PageProps<"/[lang]/contribute">["searchParams"]; locale: Locale; dict: Dictionary }) {
  const [sp, sites] = await Promise.all([searchParams, siteOptions(locale)]);
  const slug = Array.isArray(sp.site) ? sp.site[0] : sp.site;
  const topicParam = Array.isArray(sp.topic) ? sp.topic[0] : sp.topic;
  const topic = isTopic(topicParam) ? topicParam : undefined;
  const selected = slug ? sites.find((s) => s.slug === slug)?.id : undefined;
  return <ContributeForm locale={locale} t={strings(dict)} sites={sites.map(({ id, label }) => ({ id, label }))} defaultSiteId={selected} defaultTopic={topic} />;
}

export default async function ContributePage({ searchParams }: PageProps<"/[lang]/contribute">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.contribute;
  return (
    <>
      <PageIntro title={dict.contribute.title} lead={dict.contribute.lead} />
      <div className="container-page grid gap-x-16 gap-y-12 py-10 md:py-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Suspense fallback={<div className="skeleton h-[52rem]" role="status" aria-label={dict.common.loading} />}>
          <FormWithSelection searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>
        <aside aria-labelledby="next" className="lg:sticky lg:top-24">
          <h2 id="next" className="h-sub">{u.whatHappens}</h2>
          <ol className="mt-4 border-b border-line">
            {u.steps.map((s, i) => (
              <li key={s} className="grid grid-cols-[2rem_1fr] gap-2 border-t border-line py-3.5 text-[0.96rem] text-ink-soft">
                <span className="tabular font-display text-[1.15rem] leading-6 text-accent" lang="en" aria-hidden="true">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}
