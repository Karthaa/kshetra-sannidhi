import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { localText } from "@/lib/format";
import type { DistrictCoverage } from "@/lib/types";

/** Honest coverage: how many records sit at each stage, district by district. */
export function CoverageTable({ coverage, locale, dict }: { coverage: DistrictCoverage[]; locale: Locale; dict: Dictionary }) {
  const cols: { key: keyof DistrictCoverage; label: string }[] = [
    { key: "candidates", label: dict.districts.stageCandidate },
    { key: "in_research", label: dict.districts.stageResearch },
    { key: "source_supported", label: dict.districts.stageSupported },
    { key: "human_reviewed", label: dict.districts.stageReviewed },
    { key: "published", label: dict.districts.stagePublished },
  ];
  const total = (k: keyof DistrictCoverage) => coverage.reduce((n, d) => n + Number(d[k]), 0);
  return (
    <div className="mt-6 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface" tabIndex={0} role="region" aria-label={dict.districts.coverageTitle}>
      <table className="w-full min-w-[40rem] border-collapse text-left text-[0.93rem]">
        <thead>
          <tr className="border-b border-line bg-sunken/60 text-[0.82rem] text-ink-soft">
            <th scope="col" className="px-4 py-3 font-semibold">{dict.site.district}</th>
            {cols.map((c) => (<th key={c.key} scope="col" className="px-4 py-3 text-right font-semibold">{c.label}</th>))}
          </tr>
        </thead>
        <tbody>
          {coverage.map((d) => (
            <tr key={d.district_slug} className="border-b border-line last:border-0">
              <th scope="row" className="px-4 py-2.5 font-medium">
                <Link href={`/${locale}/districts/${d.district_slug}`} className="link-quiet">{localText(d.district_name_en, d.district_name_local, locale)}</Link>
              </th>
              {cols.map((c) => {
                const n = Number(d[c.key]);
                return (<td key={c.key} className={`px-4 py-2.5 text-right tabular-nums ${n ? "text-ink" : "text-ink-mute"}`} lang="en">{n}</td>);
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-line-strong bg-sunken/60 font-semibold">
            <th scope="row" className="px-4 py-3">Kerala</th>
            {cols.map((c) => (<td key={c.key} className="px-4 py-3 text-right tabular-nums" lang="en">{total(c.key)}</td>))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
