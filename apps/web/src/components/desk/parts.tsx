// Small pieces the editor's desk uses in more than one place.

import type { Locale } from "@/i18n/config";

export const label = "mb-1.5 block text-[0.94rem] font-semibold text-ink";
export const alertBox = "rounded-[var(--radius-control)] bg-st-disputed-bg px-4 py-3 text-[0.96rem] font-semibold text-st-disputed";
export const noteBox = "rounded-[var(--radius-control)] bg-brand-soft px-4 py-3 text-[0.96rem] text-ink";

/** A moment, in Indian time, in the reader's language. */
export function when(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata", timeZoneName: "short",
  }).format(d);
}

export function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="text-[0.9rem] font-semibold text-ink-mute">{name}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  );
}

