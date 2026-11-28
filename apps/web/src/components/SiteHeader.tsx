import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { navModel, searchStrings } from "@/lib/nav";
import { DesktopNav, MobileMenu } from "./HeaderNav";
import { LanguageSwitch } from "./LanguageSwitch";
import { SearchLauncher } from "./SearchLauncher";
import { TempleMark } from "./icons";

export function Brand({ locale, dict, onDark = false }: { locale: Locale; dict: Dictionary; onDark?: boolean }) {
  return (
    <Link href={`/${locale}`} className="flex min-w-0 shrink-0 items-center gap-2 rounded-[var(--radius-control)] no-underline sm:gap-2.5">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[0.65rem] sm:h-10 sm:w-10 ${onDark ? "bg-inverse text-brand-deep" : "bg-brand text-accent-soft"}`}>
        <TempleMark size={23} />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className={`whitespace-nowrap font-display text-[1rem] font-semibold sm:text-[1.18rem] ${onDark ? "text-inverse" : "text-ink"}`}>{dict.brand.name}</span>
        <span className={`hidden whitespace-nowrap text-[0.8rem] sm:block ${onDark ? "text-inverse-mute" : "text-ink-mute"}`} lang={locale === "en" ? "ml" : "en"}>{dict.brand.altName}</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const groups = navModel(locale, dict);
  const t = dict.ui.nav;
  return (
    <header className="glass sticky top-0 z-40 border-b">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-page">
        {dict.nav.skip}
      </a>
      <div className="container-page flex h-16 items-center gap-1 sm:gap-2 xl:gap-4">
        <Brand locale={locale} dict={dict} />
        <DesktopNav groups={groups} label={t.primary} />
        <div className="ml-auto flex shrink-0 items-center sm:gap-1.5">
          <SearchLauncher locale={locale} t={searchStrings(dict)} />
          <LanguageSwitch current={locale} label={dict.nav.language} compact className="max-[359px]:hidden" />
          <Link href={`/${locale}/contribute`} className="btn btn-secondary btn-sm ml-1 hidden xl:inline-flex">{dict.nav.contribute}</Link>
          <MobileMenu
            groups={groups}
            locale={locale}
            labels={{ menu: dict.nav.menu, close: t.closeMenu, primary: t.primary, language: dict.nav.language, brand: dict.brand.name, home: t.home }}
            contribute={{ href: `/${locale}/contribute`, label: dict.nav.contribute }}
          />
        </div>
      </div>
    </header>
  );
}
