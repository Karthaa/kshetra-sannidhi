import { CircleDashed } from "lucide-react";
import type { Metadata } from "next";
import { CreatorCard } from "@/components/CreatorCard";
import { MoreLink, PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { projectStrings } from "@/i18n/project";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/about", { title: dict.ui.nav.project, description: dict.about.lead });
}

export default async function AboutPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const a = dict.about;
  const u = dict.ui.about;
  return (
    <>
      <PageIntro title={dict.brand.tagline} lead={a.lead} kicker={dict.brand.positioning} />
      <div className="container-page py-10 md:py-14">
        <section aria-labelledby="mission" className="grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="mission" className="h-section">{u.missionTitle}</h2>
          <div className="prose-read space-y-5">
            {u.mission.map((p) => (<p key={p.slice(0, 24)}>{p}</p>))}
          </div>
        </section>

        <section aria-labelledby="for" className="mt-16 grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="for" className="h-section">{u.forTitle}</h2>
          <dl className="border-b border-line">
            {u.forList.map((f) => (
              <div key={f.who} className="grid gap-x-6 gap-y-1 border-t border-line py-4 sm:grid-cols-[16rem_1fr]">
                <dt className="font-display text-[1.12rem]">{f.who}</dt>
                <dd className="text-ink-soft">{f.what}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="principles" className="mt-16 grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <div>
            <h2 id="principles" className="h-section">{a.principlesTitle}</h2>
            <div className="mt-4"><MoreLink href={`/${locale}/about/methodology`}>{u.readMethod}</MoreLink></div>
          </div>
          <ol className="border-b border-line">
            {a.principles.map((p, i) => (
              <li key={p.title} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-line py-5">
                <span className="tabular font-display text-[1.3rem] leading-7 text-accent" lang="en" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-[1.18rem]">{p.title}</h3>
                  <p className="measure mt-1.5 text-ink-soft">{p.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="pending" className="mt-16 grid gap-x-14 gap-y-5 rounded-[var(--radius-panel)] bg-sunken/70 p-6 md:p-10 lg:grid-cols-[0.6fr_1.4fr]">
          <div>
            <h2 id="pending" className="h-section">{u.pendingTitle}</h2>
            <p className="mt-2.5 text-ink-soft">{u.pendingLead}</p>
          </div>
          <ul className="border-b border-line-strong/60">
            {u.pending.map((line) => (
              <li key={line} className="flex items-start gap-3 border-t border-line-strong/60 py-3">
                <CircleDashed size={18} aria-hidden="true" className="mt-1 shrink-0 text-ink-mute" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="name" className="mt-16 grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="name" className="h-section">{a.nameTitle}</h2>
          <div>
            <p className="measure text-ink-soft">{a.nameBody}</p>
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-1">
              <MoreLink href={`/${locale}/project`}>{projectStrings(locale).title}</MoreLink>
              <MoreLink href={`/${locale}/about/methodology`}>{u.readMethod}</MoreLink>
              <MoreLink href={`/${locale}/about/policies`}>{u.readPolicies}</MoreLink>
              <MoreLink href={`/${locale}/sources`}>{dict.sources.title}</MoreLink>
            </div>
          </div>
        </section>

        {/* Kept small on purpose: the record is the subject of this site, not the person who builds it. */}
        <section aria-labelledby="creator" className="mt-16 grid gap-x-14 gap-y-5 border-t border-line pt-10 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="creator" className="h-sub">{dict.ui.support.creatorTitle}</h2>
          <div>
            <CreatorCard dict={dict} />
            <p className="measure mt-4 text-[0.97rem] text-ink-soft">{dict.ui.support.aboutLine}</p>
            <div className="mt-2"><MoreLink href={`/${locale}/support`}>{dict.ui.support.footerLink}</MoreLink></div>
          </div>
        </section>
      </div>
    </>
  );
}
