import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/Section";
import { JumpNav } from "@/components/StatementList";
import { getDictionary } from "@/i18n";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/about/policies", { title: dict.ui.about.policiesTitle, description: dict.ui.about.policiesLead });
}

function Policy({ id, title, items, draft }: { id: string; title: string; items: string[]; draft?: string }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className="mt-14 grid scroll-mt-24 gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
      <div>
        <h2 id={`h-${id}`} className="h-section">{title}</h2>
        {draft && <p className="mt-3 inline-flex rounded-md bg-accent-soft px-2 py-0.5 text-[0.84rem] font-semibold text-ink">{draft}</p>}
      </div>
      <ul className="border-b border-line">
        {items.map((line) => (<li key={line} className="measure border-t border-line py-3.5 text-ink-soft">{line}</li>))}
      </ul>
    </section>
  );
}

export default async function PoliciesPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.about;
  return (
    <>
      <PageIntro
        title={u.policiesTitle}
        lead={u.policiesLead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/about`, label: dict.ui.nav.about }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      >
        <p className="measure mt-5 rounded-[var(--radius-control)] bg-accent-soft px-4 py-3 text-[0.95rem]">{u.draftNote}</p>
      </PageIntro>
      <div className="container-page py-8 md:py-10">
        <JumpNav
          label={u.policiesTitle}
          items={[
            { id: "editorial", label: u.editorialTitle },
            { id: "corrections", label: u.correctionsTitle },
            { id: "privacy", label: u.privacyTitle },
            { id: "terms", label: u.termsTitle },
            { id: "contact", label: u.contactTitle },
          ]}
        />
        <Policy id="editorial" title={u.editorialTitle} items={u.editorial} />
        <Policy id="corrections" title={u.correctionsTitle} items={u.corrections} />
        <Policy id="privacy" title={u.privacyTitle} items={u.privacy} draft={u.draftBadge} />
        <Policy id="terms" title={u.termsTitle} items={u.terms} draft={u.draftBadge} />
        <section id="contact" aria-labelledby="h-contact" className="mt-14 grid scroll-mt-24 gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]">
          <h2 id="h-contact" className="h-section">{u.contactTitle}</h2>
          <div>
            <p className="measure text-ink-soft">{u.contactBody}</p>
            <Link href={`/${locale}/about/contact`} className="btn btn-secondary mt-5">{u.contactButton}</Link>
          </div>
        </section>
      </div>
    </>
  );
}
