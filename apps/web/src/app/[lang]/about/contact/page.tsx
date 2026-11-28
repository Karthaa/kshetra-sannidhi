import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { creator } from "@/lib/creator";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/about/contact", { title: dict.ui.contact.title, description: dict.ui.contact.lead });
}

/**
 * Where to turn for what. Corrections go through the contribution form, which gives a reference
 * number. Everything else goes to the one address the founder supplied for public display.
 * No other contact detail is shown, and none is invented.
 */
export default async function ContactPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.contact;
  const s = dict.ui.support;
  const row = "grid gap-x-14 gap-y-5 lg:grid-cols-[0.6fr_1.4fr]";
  return (
    <>
      <PageIntro
        title={u.title}
        lead={u.lead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/about`, label: dict.ui.nav.about }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-10 md:py-12">
        <section aria-labelledby="corrections" className={row}>
          <h2 id="corrections" className="h-section">{u.correctionsTitle}</h2>
          <div>
            <p className="measure text-ink-soft">{u.correctionsBody}</p>
            <Link href={`/${locale}/contribute`} className="btn btn-primary mt-5">{u.correctionsButton}</Link>
          </div>
        </section>

        <section aria-labelledby="write" className={`mt-16 ${row}`}>
          <div>
            <h2 id="write" className="h-section">{u.writeTitle}</h2>
            <p className="mt-3 text-ink-soft">{u.writeLead}</p>
          </div>
          <div>
            <ul className="border-b border-line">
              {u.paths.map((p) => (
                <li key={p.title} className="grid gap-x-4 gap-y-0.5 border-t border-line py-3.5 sm:grid-cols-[12rem_1fr]">
                  <h3 className="font-sans text-[1rem] font-semibold tracking-normal">{p.title}</h3>
                  <p className="text-[0.96rem] text-ink-soft">{p.body}</p>
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-4">
              <p className="text-[0.88rem] font-semibold text-ink-mute" id="contact-address">{u.addressLabel}</p>
              <p className="mt-1 flex flex-wrap items-center gap-3">
                <a href={`mailto:${creator.email}`} className="link-quiet inline-flex min-h-11 items-center gap-2 font-semibold [overflow-wrap:anywhere]" lang="en" aria-describedby="contact-address">
                  <Mail size={17} aria-hidden="true" className="shrink-0 text-ink-mute" />
                  {creator.email}
                </a>
                <CopyButton text={creator.email} labels={{ copy: s.copy, copied: s.copied, failed: s.copyFailed, name: u.copyEmail }} />
              </p>
            </div>
            <p className="measure mt-4 text-[0.92rem] text-ink-mute">{u.note}</p>
          </div>
        </section>
      </div>
    </>
  );
}
