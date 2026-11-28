import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { navItems } from "./SiteHeader";
import { TempleMark } from "./icons";

export function SiteFooter({ locale, dict, preview }: { locale: Locale; dict: Dictionary; preview: boolean }) {
  const items = navItems(locale, dict);
  return (
    <footer className="mt-20 border-t border-line bg-paper-deep/60">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-laterite text-brass-soft"><TempleMark size={20} /></span>
            <span className="font-display text-lg font-semibold">{dict.brand.name}</span>
          </div>
          <p className="mt-3 max-w-sm text-[0.95rem] text-ink-soft">{dict.footer.about}</p>
          <p className="mt-3 text-[0.9rem] font-medium text-brass">{dict.brand.tagline}</p>
        </div>
        <nav aria-label={dict.footer.explore}>
          <h2 className="eyebrow">{dict.footer.explore}</h2>
          <ul className="mt-3 space-y-2 text-[0.95rem]">
            {items.slice(0, 4).map((i) => (<li key={i.href}><Link href={i.href} className="link-quiet">{i.label}</Link></li>))}
            <li><Link href={`/${locale}/map`} className="link-quiet">{dict.nav.map}</Link></li>
          </ul>
        </nav>
        <nav aria-label={dict.footer.project}>
          <h2 className="eyebrow">{dict.footer.project}</h2>
          <ul className="mt-3 space-y-2 text-[0.95rem]">
            {items.slice(4).map((i) => (<li key={i.href}><Link href={i.href} className="link-quiet">{i.label}</Link></li>))}
            <li><Link href={`/${locale}/contribute`} className="link-quiet">{dict.nav.contribute}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="container-page py-4 text-[0.85rem] text-ink-mute">{preview ? dict.footer.disclaimer : dict.home.coverageNote}</p>
      </div>
    </footer>
  );
}
