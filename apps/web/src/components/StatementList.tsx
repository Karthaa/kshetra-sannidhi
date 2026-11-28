import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { localText, siteName } from "@/lib/format";
import type { ClaimListing } from "@/lib/types";
import { StatusChip } from "./StatusChip";

/** Take statements so that every place appears once before any place appears twice. */
export function spreadBySite(claims: ClaimListing[], limit: number): ClaimListing[] {
  const queues = new Map<string, ClaimListing[]>();
  for (const c of claims) queues.set(c.site.slug, [...(queues.get(c.site.slug) ?? []), c]);
  const out: ClaimListing[] = [];
  while (out.length < limit) {
    let took = false;
    for (const q of queues.values()) {
      const next = q.shift();
      if (!next) continue;
      out.push(next);
      took = true;
      if (out.length === limit) break;
    }
    if (!took) break;
  }
  return out;
}

/**
 * Statements from many records, each with its label and the record it belongs to.
 * `reading` sets them as reading text (for stories); otherwise as interface text.
 */
export function StatementList({ claims, locale, dict, reading = false }: { claims: ClaimListing[]; locale: Locale; dict: Dictionary; reading?: boolean }) {
  return (
    <ul className="gap-x-14 md:columns-2">
      {claims.map((c) => {
        const where = siteName(c.site, locale);
        const translated = locale === "ml" && c.statement_ml;
        return (
          <li key={c.id} className="mb-8 break-inside-avoid border-t border-line pt-4">
            <StatusChip status={c.status} claimType={c.claim_type} dict={dict} />
            <p className={reading ? "prose-read mt-3" : "mt-2.5 text-[1rem] text-ink"} lang={translated ? "ml" : "en"}>{translated ? c.statement_ml : c.statement}</p>
            {translated && <p className="mt-1.5 text-[0.8rem] text-ink-mute">{dict.site.machineTranslation}</p>}
            <p className="mt-3 text-[0.93rem]">
              <Link href={`/${locale}/temples/${c.site.slug}#claim-${c.id.slice(0, 8)}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
              <span className="text-ink-mute">, {localText(c.site.district_name_en, c.site.district_name_local, locale)}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Links that jump to sections further down the same page. */
export function JumpNav({ items, label }: { items: { id: string; label: string; count?: number }[]; label: string }) {
  return (
    <nav aria-label={label} className="border-b border-line">
      <ul className="no-scrollbar strip-fade -mb-px flex gap-1 overflow-x-auto">
        {items.map((i) => (
          <li key={i.id} className="shrink-0">
            <a href={`#${i.id}`} className="inline-flex h-12 items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-3 text-[0.95rem] font-semibold text-ink-soft no-underline transition-colors duration-[var(--duration-fast)] hover:border-accent-bright hover:text-brand">
              {i.label}
              {i.count != null && <span className="tabular font-normal text-ink-mute" lang="en">{i.count}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
