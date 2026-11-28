import { PenLine } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageIntro } from "@/components/Section";
import { JumpNav, StatementList, spreadBySite } from "@/components/StatementList";
import { getDictionary } from "@/i18n";
import { getClaimsByType } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/stories", { title: dict.ui.stories.title, description: dict.ui.stories.lead });
}

export default async function StoriesPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.stories;
  const claims = await getClaimsByType(["legend", "founding", "history"]);
  // A legend belongs under "as it is told" whatever its label; history is limited to what is not a traditional account.
  const told = spreadBySite(claims.filter((c) => c.claim_type === "legend"), 30);
  const written = spreadBySite(claims.filter((c) => c.claim_type !== "legend" && c.status !== "traditional_account"), 24);

  return (
    <>
      <PageIntro title={u.title} lead={u.lead} />
      <div className="container-page py-8 md:py-10">
        {told.length + written.length === 0 ? (
          <EmptyState title={u.none} />
        ) : (
          <>
            <JumpNav label={u.title} items={[{ id: "told", label: u.toldTitle, count: told.length }, { id: "written", label: u.recordTitle, count: written.length }]} />

            <section id="told" aria-labelledby="h-told" className="mt-12 scroll-mt-24">
              <h2 id="h-told" className="h-section">{u.toldTitle}</h2>
              <p className="measure mb-8 mt-2.5 text-ink-soft">{u.toldLead}</p>
              <StatementList claims={told} locale={locale} dict={dict} reading />
            </section>

            <section id="written" aria-labelledby="h-written" className="mt-10 scroll-mt-24">
              <h2 id="h-written" className="h-section">{u.recordTitle}</h2>
              <p className="measure mb-8 mt-2.5 text-ink-soft">{u.recordLead}</p>
              <StatementList claims={written} locale={locale} dict={dict} reading />
            </section>
          </>
        )}

        <aside className="mt-6 flex items-start gap-4 rounded-[var(--radius-panel)] border border-dashed border-line-strong bg-sunken/50 p-6">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-surface text-ink-mute"><PenLine size={22} aria-hidden="true" /></span>
          <div>
            <p className="font-semibold">{u.pendingTitle}</p>
            <p className="measure mt-1 text-[0.95rem] text-ink-soft">{u.pendingBody}</p>
          </div>
        </aside>
      </div>
    </>
  );
}
