import { ChevronDown, ExternalLink, Split } from "lucide-react";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { safeHttpUrl } from "@/lib/format";
import type { ClaimRow, EvidenceRow } from "@/lib/types";
import { StatusChip } from "./StatusChip";

export interface ClaimText {
  text: string;
  lang: string;
  /** Set when the text shown is a translation of the recorded statement. */
  translation: { machine: boolean; reviewed: boolean } | null;
}

/** The statement to show for a locale. The recorded original is never replaced: callers show it beside a translation. */
export function claimText(claim: Pick<ClaimRow, "statement" | "language_code" | "claim_translations">, locale: Locale): ClaimText {
  if (claim.language_code !== locale) {
    const t = claim.claim_translations.find((x) => x.language_code === locale);
    if (t) {
      return {
        text: t.statement,
        lang: locale,
        translation: { machine: t.origin === "machine_translation", reviewed: t.review === "human_reviewed" },
      };
    }
  }
  return { text: claim.statement, lang: claim.language_code, translation: null };
}

function SourceLine({ ev, dict }: { ev: EvidenceRow; dict: Dictionary }) {
  const s = ev.sources;
  if (!s) return null;
  const url = safeHttpUrl(s.url);
  return (
    <p className="text-[0.96rem]" lang="en">
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet font-semibold">
          {s.title}
          <ExternalLink size={13} aria-hidden="true" className="ml-1 inline-block align-[-1px] text-ink-mute" />
          <span className="sr-only"> ({dict.common.external})</span>
        </a>
      ) : (
        <span className="font-semibold">{s.title}</span>
      )}
      {s.publisher ? <span className="text-ink-mute">, {s.publisher}</span> : null}
    </p>
  );
}

export function EvidenceList({ evidence, dict }: { evidence: EvidenceRow[]; dict: Dictionary }) {
  return (
    <ul className="mt-3 space-y-2.5">
      {evidence.map((ev) => (
        <li key={ev.id} className={`rounded-[var(--radius-control)] border-l-2 bg-page px-4 py-3 ${ev.supports ? "border-st-verified/60" : "border-st-disputed/70"}`}>
          <SourceLine ev={ev} dict={dict} />
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.82rem] text-ink-mute">
            <span className={`font-semibold ${ev.supports ? "text-st-verified" : "text-st-disputed"}`}>
              {ev.supports ? dict.site.supports : dict.site.contradicts}
            </span>
            {ev.sources && <span className="font-mono text-[0.76rem]" lang="en">{ev.sources.code}</span>}
            {ev.sources && (
              <span>
                {dict.sources.reliability}: {dict.sources.reliabilityLabels[ev.sources.reliability]}
              </span>
            )}
            {ev.locator && (
              <span lang="en">
                {dict.site.locator}: {ev.locator}
              </span>
            )}
          </p>
          <p className="mt-2 text-[0.95rem] text-ink-soft" lang="en">{ev.summary}</p>
          {ev.quote && (
            <blockquote className="mt-2 border-l-2 border-accent-bright/60 pl-3 text-[0.95rem] italic text-ink-soft" lang={ev.quote_language ?? undefined}>
              {ev.quote}
            </blockquote>
          )}
        </li>
      ))}
    </ul>
  );
}

/** One statement with its label, its translation note, any disagreement, and its evidence. */
export function ClaimItem({ claim, locale, dict, open = false }: { claim: ClaimRow; locale: Locale; dict: Dictionary; open?: boolean }) {
  const shown = claimText(claim, locale);
  const evidence = [...claim.claim_evidence].sort((a, b) => Number(b.supports) - Number(a.supports));
  return (
    <li className="scroll-mt-36 border-t border-line py-5 first:border-t-0 first:pt-0" id={`claim-${claim.id.slice(0, 8)}`}>
      <StatusChip status={claim.status} claimType={claim.claim_type} sources={evidence.filter((e) => e.supports).length} dict={dict} />
      <p className="mt-2.5 max-w-[68ch] text-[1.04rem] text-ink" lang={shown.lang}>{shown.text}</p>

      {shown.translation && (
        <details className="mt-2 text-[0.88rem]">
          <summary className="inline-flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 text-ink-mute hover:text-brand">
            {shown.translation.machine && !shown.translation.reviewed && (
              <span className="rounded bg-st-neutral-bg px-1.5 py-0.5 font-medium text-st-neutral">{dict.site.machineTranslation}</span>
            )}
            <span className="link-quiet">{dict.site.original}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <p className="mt-2 max-w-[68ch] border-l-2 border-line-strong pl-3 text-[0.96rem] text-ink-soft" lang={claim.language_code}>{claim.statement}</p>
        </details>
      )}

      {claim.conflict_note && (
        <div className="mt-3 flex max-w-[68ch] gap-2.5 rounded-[var(--radius-control)] bg-st-disputed-bg px-4 py-3 text-[0.96rem]">
          <Split size={18} aria-hidden="true" className="mt-1 shrink-0 text-st-disputed" />
          <p>
            <strong className="font-semibold text-st-disputed">{dict.site.conflict}. </strong>
            <span lang="en">{claim.conflict_note}</span>
          </p>
        </div>
      )}

      {evidence.length > 0 && (
        <details className="group/ev mt-2.5 max-w-[68ch]" open={open}>
          <summary className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-[0.92rem] font-semibold text-brand hover:text-brand-deep">
            {dict.site.evidence(evidence.length)}
            <ChevronDown size={16} aria-hidden="true" className="transition-transform duration-[var(--duration-base)] ease-[var(--ease-out-soft)] group-open/ev:rotate-180" />
          </summary>
          <EvidenceList evidence={evidence} dict={dict} />
        </details>
      )}
    </li>
  );
}
