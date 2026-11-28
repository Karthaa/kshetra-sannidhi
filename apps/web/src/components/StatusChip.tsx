import type { Dictionary } from "@/i18n";
import type { ClaimStatus } from "@/lib/types";
import { CheckIcon, ClockIcon, DocIcon, LayersIcon, ScrollIcon, SplitIcon } from "./icons";

const STYLE: Record<ClaimStatus, { cls: string; Icon: typeof CheckIcon }> = {
  verified: { cls: "bg-st-verified-bg text-st-verified border-st-verified/25", Icon: CheckIcon },
  multi_source: { cls: "bg-st-multi-bg text-st-multi border-st-multi/25", Icon: LayersIcon },
  single_source: { cls: "bg-st-single-bg text-st-single border-st-single/25", Icon: DocIcon },
  traditional_account: { cls: "bg-st-tradition-bg text-st-tradition border-st-tradition/25", Icon: ScrollIcon },
  disputed: { cls: "bg-st-disputed-bg text-st-disputed border-st-disputed/25", Icon: SplitIcon },
  outdated: { cls: "bg-st-neutral-bg text-st-neutral border-st-neutral/25", Icon: ClockIcon },
  community_contributed: { cls: "bg-st-neutral-bg text-st-neutral border-st-neutral/25", Icon: DocIcon },
  unverified: { cls: "bg-st-neutral-bg text-st-neutral border-st-neutral/25", Icon: DocIcon },
  rejected: { cls: "bg-st-neutral-bg text-st-neutral border-st-neutral/25", Icon: DocIcon },
};

export function StatusChip({ status, dict, title = true }: { status: ClaimStatus; dict: Dictionary; title?: boolean }) {
  const { cls, Icon } = STYLE[status];
  const text = dict.claimStatus[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.8rem] font-semibold leading-6 whitespace-nowrap ${cls}`}
      title={title ? text.body : undefined}
    >
      <Icon size={14} />
      {text.label}
    </span>
  );
}

export const PUBLIC_STATUSES: ClaimStatus[] = ["verified", "multi_source", "single_source", "traditional_account", "disputed"];

export function StatusLegend({ dict }: { dict: Dictionary }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {PUBLIC_STATUSES.map((s) => (
        <div key={s} className="rounded-xl border border-line bg-surface p-4">
          <dt><StatusChip status={s} dict={dict} title={false} /></dt>
          <dd className="mt-2 text-[0.95rem] text-ink-soft">{dict.claimStatus[s].body}</dd>
        </div>
      ))}
    </dl>
  );
}
