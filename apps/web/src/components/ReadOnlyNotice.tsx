import { Lock } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { readOnlyStrings } from "@/i18n/readonly";

/** Shown in place of a form while the site runs from its saved copy and cannot store anything. */
export function ReadOnlyNotice({ locale }: { locale: Locale }) {
  const t = readOnlyStrings(locale);
  return (
    <section aria-labelledby="read-only" className="rounded-[var(--radius-panel)] border border-line bg-surface px-6 py-6 shadow-card md:px-8">
      <h2 id="read-only" className="h-sub flex items-center gap-2.5">
        <Lock size={20} aria-hidden="true" className="shrink-0 text-accent" />
        {t.title}
      </h2>
      <p className="mt-3 max-w-[62ch] text-ink-soft">{t.body}</p>
      <p className="mt-2 max-w-[62ch] text-ink-soft">{t.meanwhile}</p>
      <p className="mt-5">
        <Link href={`/${locale}/temples`} className="btn btn-primary">{t.browse}</Link>
      </p>
    </section>
  );
}
