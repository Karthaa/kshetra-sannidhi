import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { ML_MONTHS } from "@/lib/format";

/**
 * The twelve Malayalam months as one calendar strip. Months with recorded
 * festivals link to them. The present month is marked, and labelled approximate.
 */
export function MonthStrip({ counts, current, locale, dict, hrefBase }: { counts: Map<string, number>; current: string | null; locale: Locale; dict: Dictionary; hrefBase: string }) {
  return (
    <ol aria-label={dict.ui.home.monthsLabel} className="grid grid-cols-3 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-4 md:grid-cols-6">
      {ML_MONTHS.map((m) => {
        const n = counts.get(m.key) ?? 0;
        const now = m.key === current;
        const body = (
          <>
            <span className={`block h-[3px] ${now ? "bg-accent-bright" : "bg-transparent"}`} aria-hidden="true" />
            <span className="block px-2.5 pb-3 pt-2.5">
              <span className={`block font-display text-[1.02rem] leading-tight ${n ? "text-ink" : "text-ink-mute"}`} lang={locale}>{locale === "ml" ? m.ml : m.en}</span>
              <span className="block text-[0.8rem] text-ink-mute" lang={locale === "ml" ? "en" : "ml"}>{locale === "ml" ? m.en : m.ml}</span>
              <span className="tabular mt-2 block text-[0.82rem] font-semibold text-ink-soft">{n ? dict.ui.festivals.countIn(n) : <span aria-hidden="true" className="font-normal text-line-strong">0</span>}</span>
              {now && <span className="mt-1 block text-[0.76rem] font-semibold text-accent">{dict.ui.home.aroundNow}</span>}
            </span>
          </>
        );
        return (
          <li key={m.key} className={now ? "bg-accent-soft/60" : "bg-surface"} aria-current={now ? "date" : undefined}>
            {n ? (
              <a href={`${hrefBase}#${m.key}`} className="block h-full no-underline transition-colors duration-[var(--duration-fast)] hover:bg-brand-soft">{body}</a>
            ) : (
              <div className="h-full">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
