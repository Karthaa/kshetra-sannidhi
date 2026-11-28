import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { LanguageSwitch } from "./LanguageSwitch";
import { MenuIcon, TempleMark } from "./icons";

export function navItems(locale: Locale, dict: Dictionary) {
  return [
    { href: `/${locale}/temples`, label: dict.nav.temples },
    { href: `/${locale}/festivals`, label: dict.nav.festivals },
    { href: `/${locale}/traditions`, label: dict.nav.traditions },
    { href: `/${locale}/districts`, label: dict.nav.districts },
    { href: `/${locale}/sources`, label: dict.nav.sources },
    { href: `/${locale}/about`, label: dict.nav.about },
  ];
}

export function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const items = navItems(locale, dict);
  return (
    <header className="border-b border-line bg-paper/90 backdrop-blur-sm">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-paper">
        {dict.nav.skip}
      </a>
      <div className="container-page flex items-center justify-between gap-3 py-3.5">
        <Link href={`/${locale}`} className="flex min-w-0 items-center gap-2 no-underline sm:gap-2.5 xl:shrink-0">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-laterite text-brass-soft sm:h-10 sm:w-10">
            <TempleMark size={22} />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="whitespace-nowrap font-display text-[1rem] font-semibold text-ink sm:text-[1.2rem]">{dict.brand.name}</span>
            <span className="whitespace-nowrap text-[0.78rem] text-ink-mute" lang={locale === "en" ? "ml" : "en"}>{dict.brand.altName}</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden min-w-0 items-center gap-0.5 xl:flex">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className="whitespace-nowrap rounded-md px-2.5 py-1.5 text-[0.95rem] font-medium text-ink-soft no-underline hover:bg-paper-deep hover:text-laterite-deep">
              {i.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitch current={locale} label={dict.nav.language} />
          <details className="relative xl:hidden">
            <summary className="grid h-10 w-10 place-items-center rounded-full border border-line-strong bg-surface text-ink" aria-label={dict.nav.menu}>
              <MenuIcon size={20} />
            </summary>
            <nav aria-label="Primary" className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-card">
              {[...items, { href: `/${locale}/contribute`, label: dict.nav.contribute }].map((i) => (
                <Link key={i.href} href={i.href} className="block rounded-lg px-3 py-2.5 font-medium text-ink no-underline hover:bg-paper-deep">
                  {i.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
