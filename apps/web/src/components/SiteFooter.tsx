import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { projectStrings } from "@/i18n/project";
import { creator } from "@/lib/creator";
import { formatDate } from "@/lib/format";
import { savedCopyDate } from "@/lib/snapshot";
import { LanguageSwitch } from "./LanguageSwitch";
import { Brand } from "./SiteHeader";

export function SiteFooter({ locale, dict, preview }: { locale: Locale; dict: Dictionary; preview: boolean }) {
  const t = dict.ui.nav;
  const p = `/${locale}`;
  const project = projectStrings(locale);
  const saved = savedCopyDate();
  const columns = [
    {
      title: dict.ui.footer.explore,
      links: [
        { href: `${p}/temples`, label: t.temples },
        { href: `${p}/districts`, label: t.districts },
        { href: `${p}/deities`, label: t.deities },
        { href: `${p}/festivals`, label: t.festivals },
        { href: `${p}/calendar`, label: t.calendar },
        { href: `${p}/map`, label: t.map },
      ],
    },
    {
      title: dict.ui.footer.record,
      links: [
        { href: `${p}/heritage`, label: t.heritage },
        { href: `${p}/stories`, label: t.stories },
        { href: `${p}/traditions`, label: t.traditions },
        { href: `${p}/sources`, label: t.sources },
      ],
    },
    {
      title: dict.ui.footer.project,
      links: [
        { href: `${p}/about`, label: t.project },
        { href: `${p}/project`, label: project.nav },
        { href: `${p}/about/methodology`, label: t.methodology },
        { href: `${p}/contribute`, label: t.contribute },
        { href: `${p}/support`, label: dict.ui.support.footerLink },
      ],
    },
    {
      title: dict.ui.footer.help,
      links: [
        { href: `${p}/about/contact`, label: t.contact },
        { href: `${p}/contribute?topic=correction`, label: dict.ui.footer.correction },
        { href: `${p}/about/policies#editorial`, label: dict.ui.footer.editorial },
        { href: `${p}/about/policies#privacy`, label: dict.ui.footer.privacy },
        { href: `${p}/about/policies#terms`, label: dict.ui.footer.terms },
      ],
    },
  ];
  const link = "inline-flex min-h-9 items-center text-inverse-mute underline decoration-transparent underline-offset-4 transition-colors duration-[var(--duration-fast)] hover:text-inverse hover:decoration-accent-bright";
  return (
    <footer className="mt-24 bg-brand-deep text-inverse">
      <div className="container-page grid gap-x-10 gap-y-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.1fr]">
        <div>
          <Brand locale={locale} dict={dict} onDark />
          <p className="mt-5 max-w-sm text-[0.97rem] text-inverse-mute">{dict.footer.about}</p>
          <p className="mt-4 font-display text-[1.05rem] text-inverse">{dict.brand.tagline}</p>
        </div>
        {columns.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="font-sans text-[0.9rem] font-semibold tracking-normal text-inverse">{c.title}</h2>
            <ul className="mt-3 text-[0.97rem]">
              {c.links.map((l) => (<li key={l.href}><Link href={l.href} className={link}>{l.label}</Link></li>))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/12">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5 text-[0.86rem] text-inverse-mute">
          <div className="space-y-1">
            <p>{preview ? dict.footer.disclaimer : dict.home.coverageNote}</p>
            <p>{dict.ui.footer.photos}</p>
            <p>
              <span lang={locale === "ml" ? "ml" : "en"}>{dict.ui.support.footerFounded(creator.name)}</span>
              {" · "}<a href={creator.linkedin} target="_blank" rel="me noopener noreferrer" className="underline decoration-white/30 underline-offset-4 hover:text-inverse" lang="en">LinkedIn</a>
              {" · "}<a href={creator.github} target="_blank" rel="me noopener noreferrer" className="underline decoration-white/30 underline-offset-4 hover:text-inverse" lang="en">GitHub</a>
            </p>
            {saved && (
              <p>
                <Link href={`${p}/project#backend`} className="underline decoration-white/30 underline-offset-4 hover:text-inverse">{project.footerNote(formatDate(saved, locale))}</Link>
              </p>
            )}
          </div>
          {/* Language access: the same page in the other language, from the foot of every page. */}
          <div className="flex flex-wrap items-center gap-x-2">
            <span aria-hidden="true">{dict.ui.footer.language}</span>
            <LanguageSwitch current={locale} label={dict.ui.footer.language} onDark />
          </div>
        </div>
      </div>
    </footer>
  );
}
