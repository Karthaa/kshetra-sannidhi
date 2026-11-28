import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CardGrid, RecordCard } from "@/components/RecordCard";
import { EmptyState, PageIntro } from "@/components/Section";
import { JumpNav, StatementList, spreadBySite } from "@/components/StatementList";
import { getDictionary } from "@/i18n";
import { getClaimsByType, getSiteCards } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/heritage", { title: dict.ui.heritage.title, description: dict.ui.heritage.lead });
}

export default async function HeritagePage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.heritage;
  const [cards, claims] = await Promise.all([getSiteCards(), getClaimsByType(["heritage_status", "inscription"])]);
  const groves = cards.filter((c) => c.site_type === "kavu" || c.site_type === "shrine");
  const caves = cards.filter((c) => c.site_type === "cave_temple");
  const protection = spreadBySite(claims, 24);

  return (
    <>
      <PageIntro title={u.title} lead={u.lead} />
      <div className="container-page py-8 md:py-10">
        <JumpNav
          label={u.title}
          items={[
            { id: "groves", label: u.grovesTitle, count: groves.length },
            { id: "caves", label: u.cavesTitle, count: caves.length },
            { id: "protection", label: u.protectedTitle, count: protection.length },
            { id: "care", label: u.careTitle },
          ]}
        />

        <section id="groves" aria-labelledby="h-groves" className="mt-12 scroll-mt-24">
          <h2 id="h-groves" className="h-section">{u.grovesTitle}</h2>
          <p className="measure mb-7 mt-2.5 text-ink-soft">{u.grovesLead}</p>
          {groves.length ? <CardGrid>{groves.map((s) => (<RecordCard key={s.id} site={s} locale={locale} dict={dict} />))}</CardGrid> : <EmptyState title={u.none} />}
        </section>

        <section id="caves" aria-labelledby="h-caves" className="mt-16 scroll-mt-24">
          <h2 id="h-caves" className="h-section">{u.cavesTitle}</h2>
          <p className="measure mb-7 mt-2.5 text-ink-soft">{u.cavesLead}</p>
          {caves.length ? <CardGrid>{caves.map((s) => (<RecordCard key={s.id} site={s} locale={locale} dict={dict} />))}</CardGrid> : <EmptyState title={u.none} />}
        </section>

        <section id="protection" aria-labelledby="h-protection" className="mt-16 scroll-mt-24">
          <h2 id="h-protection" className="h-section">{u.protectedTitle}</h2>
          <p className="measure mb-7 mt-2.5 text-ink-soft">{u.protectedLead}</p>
          {protection.length ? <StatementList claims={protection} locale={locale} dict={dict} /> : <EmptyState title={u.none} />}
        </section>

        <section id="care" aria-labelledby="h-care" className="mt-12 scroll-mt-24 rounded-[var(--radius-panel)] bg-brand px-7 py-10 text-inverse md:px-12 md:py-12">
          <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <ShieldCheck size={30} aria-hidden="true" className="text-accent-bright" />
              <h2 id="h-care" className="h-section mt-4 text-white">{u.careTitle}</h2>
              <Link href={`/${locale}/contribute`} className="btn btn-on-dark mt-6">{u.tell}</Link>
            </div>
            <ul className="border-b border-white/15">
              {u.care.map((line) => (<li key={line} className="border-t border-white/15 py-3.5 text-inverse">{line}</li>))}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
