import { Check, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CreatorCard } from "@/components/CreatorCard";
import { PageIntro } from "@/components/Section";
import { SupportPanel } from "@/components/SupportPanel";
import { getDictionary, type Dictionary } from "@/i18n";
import { creator } from "@/lib/creator";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import { readSupportConfig } from "@/lib/support-config";
import { supportStrings } from "@/lib/support-strings";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/support", { title: dict.ui.support.title, description: dict.ui.support.voluntary });
}

/**
 * The payment details are read when the page is asked for, not when the site is built,
 * so they can be set or withdrawn by changing the server's configuration and restarting it.
 */
async function Payment({ dict }: { dict: Dictionary }) {
  await connection();
  const config = readSupportConfig(process.env, creator.name);
  return <SupportPanel upi={config.upi} bank={config.bank} t={supportStrings(dict)} />;
}

export default async function SupportPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const t = dict.ui.support;
  const row = "grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]";
  return (
    <>
      <PageIntro title={t.title} lead={t.lead} />
      <div className="container-page py-10 md:py-14">
        <p className="measure font-display text-[1.12rem] leading-relaxed">{t.voluntary}</p>

        <section aria-labelledby="helps" className={`mt-12 ${row}`}>
          <div>
            <h2 id="helps" className="h-section">{t.helpsTitle}</h2>
            <p className="mt-2.5 text-ink-soft">{t.helpsLead}</p>
          </div>
          <ul className="border-b border-line">
            {t.helps.map((line) => (
              <li key={line} className="flex items-start gap-3 border-t border-line py-3">
                <Check size={18} aria-hidden="true" className="mt-1 shrink-0 text-brand" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="give" className={`mt-16 ${row}`}>
          <h2 id="give" className="h-section">{t.giveTitle}</h2>
          <Suspense fallback={<div role="status" aria-label={t.loading} className="skeleton h-40" />}>
            <Payment dict={dict} />
          </Suspense>
        </section>

        <section aria-labelledby="how" className={`mt-16 ${row}`}>
          <h2 id="how" className="h-section">{t.stepsTitle}</h2>
          <div>
            <ol className="border-b border-line">
              {t.steps.map((step, i) => (
                <li key={step} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-line py-4">
                  <span className="tabular font-display text-[1.3rem] leading-7 text-accent" lang="en" aria-hidden="true">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <h3 className="h-sub mt-8 flex items-center gap-2"><ShieldCheck size={19} aria-hidden="true" className="text-brand" />{t.safetyTitle}</h3>
            <ul className="mt-2 space-y-2.5 text-[0.97rem] text-ink-soft">
              {t.safety.map((line) => (<li key={line} className="measure">{line}</li>))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="creator" className={`mt-16 border-t border-line pt-10 ${row}`}>
          <h2 id="creator" className="h-sub">{t.creatorTitle}</h2>
          <CreatorCard dict={dict} />
        </section>
      </div>
    </>
  );
}
