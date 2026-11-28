import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { safeHttpUrl } from "@/lib/format";
import type { ClaimRow, EvidenceRow } from "@/lib/types";
import { StatusChip } from "./StatusChip";
import { ChevronIcon, ExternalIcon, SplitIcon } from "./icons";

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
    <p className="text-[0.95rem]" lang="en">
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet font-semibold">
          {s.title}
          <ExternalIcon size={13} className="ml-1 inline-block align-[-1px] text-ink-mute" />
          <span className="sr-only"> ({dict.common.external})</span>
        </a>
      ) : (
        <span className="font-semibold">{s.title}</span>
      )}
      {s.publisher ? <span className="text-ink-mute"> · {s.publisher}</span> : null}
    </p>
  );
}

export function EvidenceList({ evidence, dict }: { evidence: EvidenceRow[]; dict: Dictionary }) {
  return (
    <ul className="mt-3 space-y-3">
      {evidence.map((ev) => (
        <li key={ev.id} className={`rounded-lg border bg-paper/60 p-3.5 ${ev.supports ? "border-line" : "border-st-disputed/40"}`}>
          <SourceLine ev={ev} dict={dict} />
          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8rem] text-ink-mute">
            <span className={`font-semibold ${ev.supports ? "text-st-verified" : "text-st-disputed"}`}>
              {ev.supports ? dict.site.supports : dict.site.contradicts}
            </span>
            {ev.sources && <span className="font-mono text-[0.75rem]" lang="en">{ev.sources.code}</span>}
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
            <blockquote className="mt-2 border-l-2 border-brass/50 pl-3 text-[0.95rem] italic text-ink-soft" lang={ev.quote_language ?? undefined}>
              {ev.quote}
            </blockquote>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ClaimItem({ claim, locale, dict, open = false }: { claim: ClaimRow; locale: Locale; dict: Dictionary; open?: boolean }) {
  const shown = claimText(claim, locale);
  const evidence = [...claim.claim_evidence].sort((a, b) => Number(b.supports) - Number(a.supports));
  return (
    <li className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card" id={`claim-${claim.id.slice(0, 8)}`}>
      <StatusChip status={claim.status} dict={dict} />
      <p className="mt-3 text-[1.02rem] text-ink" lang={shown.lang}>{shown.text}</p>

      {shown.translation && (
        <details className="mt-2 text-[0.88rem]">
          <summary className="inline-flex items-center gap-1 text-ink-mute hover:text-laterite-deep">
            {shown.translation.machine && !shown.translation.reviewed && (
              <span className="rounded bg-st-neutral-bg px-1.5 py-0.5 font-medium text-st-neutral">{dict.site.machineTranslation}</span>
            )}
            <span className="link-quiet">{dict.site.original}</span>
            <ChevronIcon size={14} />
          </summary>
          <p className="mt-2 border-l-2 border-line-strong pl-3 text-[0.95rem] text-ink-soft" lang={claim.language_code}>{claim.statement}</p>
        </details>
      )}

      {claim.conflict_note && (
        <div className="mt-3 flex gap-2.5 rounded-lg border border-st-disputed/30 bg-st-disputed-bg/60 p-3.5 text-[0.95rem]">
          <SplitIcon size={18} className="mt-1 shrink-0 text-st-disputed" />
          <p>
            <strong className="font-semibold text-st-disputed">{dict.site.conflict}. </strong>
            <span lang="en">{claim.conflict_note}</span>
          </p>
        </div>
      )}

      {evidence.length > 0 && (
        <details className="group/ev mt-3" open={open}>
          <summary className="inline-flex items-center gap-1.5 rounded-md py-1 text-[0.9rem] font-semibold text-laterite hover:text-laterite-deep">
            {dict.site.evidence(evidence.length)}
            <ChevronIcon size={16} className="transition-transform group-open/ev:rotate-180" />
          </summary>
          <EvidenceList evidence={evidence} dict={dict} />
        </details>
      )}
    </li>
  );
}
