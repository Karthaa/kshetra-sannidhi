import { BadgeCheck, FileText, ScrollText, Split, Users, type LucideIcon } from "lucide-react";
import type { Dictionary } from "@/i18n";
import type { ClaimStatus, ClaimType } from "@/lib/types";

/**
 * The four public evidence labels. The database keeps finer statuses
 * (one source, several sources, traditional account); this is only how they
 * are shown, so the mapping can change without touching the data.
 */
export type EvidenceLabel = "verified" | "documented" | "community" | "differ";
export const EVIDENCE_LABELS: EvidenceLabel[] = ["verified", "documented", "community", "differ"];

export function evidenceLabel(status: ClaimStatus): EvidenceLabel | null {
  switch (status) {
    case "verified":
      return "verified";
    case "multi_source":
    case "single_source":
    case "traditional_account":
      return "documented";
    case "community_contributed":
      return "community";
    case "disputed":
      return "differ";
    default:
      return null; // outdated, unverified and rejected statements are not shown to the public
  }
}

/** A tradition, legend or belief. Marked beside the evidence label, never instead of it. */
export function isTradition(status: ClaimStatus, claimType?: ClaimType | null): boolean {
  return status === "traditional_account" || claimType === "legend";
}

// Each label has its own glyph as well as its own colour, so the meaning never depends on colour alone.
const STYLE: Record<EvidenceLabel, { cls: string; Icon: LucideIcon }> = {
  verified: { cls: "bg-st-verified-bg text-st-verified", Icon: BadgeCheck },
  documented: { cls: "bg-st-documented-bg text-st-documented", Icon: FileText },
  community: { cls: "bg-st-community-bg text-st-community", Icon: Users },
  differ: { cls: "bg-st-disputed-bg text-st-disputed", Icon: Split },
};

const chip = "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.82rem] font-semibold leading-6 whitespace-nowrap";

export function EvidenceChip({ label, dict, title = true }: { label: EvidenceLabel; dict: Dictionary; title?: boolean }) {
  const { cls, Icon } = STYLE[label];
  const text = dict.ui.evidence[label];
  return (
    <span className={`${chip} ${cls}`} title={title ? text.body : undefined}>
      <Icon size={14} aria-hidden="true" />
      {text.label}
    </span>
  );
}

export function TraditionMark({ dict, title = true }: { dict: Dictionary; title?: boolean }) {
  const text = dict.ui.evidence.tradition;
  return (
    <span className={`${chip} border border-line-strong bg-surface py-[1px] text-ink-soft`} title={title ? text.body : undefined}>
      <ScrollText size={14} aria-hidden="true" />
      {text.label}
    </span>
  );
}

/**
 * The label for one statement: its evidence label, the number of sources when
 * it is source documented, and the tradition marker where it applies.
 */
export function StatusChip({ status, dict, title = true, claimType, sources }: {
  status: ClaimStatus;
  dict: Dictionary;
  title?: boolean;
  claimType?: ClaimType | null;
  sources?: number;
}) {
  const label = evidenceLabel(status);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1.5 align-middle">
      {label ? (
        <EvidenceChip label={label} dict={dict} title={title} />
      ) : (
        <span className={`${chip} bg-st-neutral-bg text-st-neutral`}>{dict.claimStatus[status].label}</span>
      )}
      {label === "documented" && sources !== undefined && sources > 0 && (
        <span className="tabular text-[0.82rem] text-ink-mute">{dict.ui.evidence.sourceCount(sources)}</span>
      )}
      {isTradition(status, claimType) && <TraditionMark dict={dict} title={title} />}
    </span>
  );
}

/** What each label means, as a definition list. `columns` lays it out for wide pages. */
export function StatusLegend({ dict, columns = false }: { dict: Dictionary; columns?: boolean }) {
  const e = dict.ui.evidence;
  const row = "grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[12.5rem_1fr]";
  return (
    <div>
      <dl className={columns ? "grid gap-x-10 md:grid-cols-2" : ""}>
        {EVIDENCE_LABELS.map((l) => (
          <div key={l} className={row}>
            <dt><EvidenceChip label={l} dict={dict} title={false} /></dt>
            <dd className="text-[0.96rem] text-ink-soft">{e[l].body}</dd>
          </div>
        ))}
        <div className={row}>
          <dt><TraditionMark dict={dict} title={false} /></dt>
          <dd className="text-[0.96rem] text-ink-soft">{e.tradition.body}</dd>
        </div>
      </dl>
      <p className="border-t border-line pt-3.5 text-[0.9rem] text-ink-mute">{e.note}</p>
    </div>
  );
}
