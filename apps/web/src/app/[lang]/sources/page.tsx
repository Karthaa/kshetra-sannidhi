import type { Metadata } from "next";
import { PageIntro } from "@/components/Section";
import { ExternalIcon } from "@/components/icons";
import { getDictionary } from "@/i18n";
import { getSources } from "@/lib/data";
import { safeHttpUrl } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";
import type { Reliability } from "@/lib/types";

const ORDER: Reliability[] = ["high", "medium", "low", "unassessed"];
const TONE: Record<Reliability, string> = {
  high: "bg-st-verified-bg text-st-verified border-st-verified/25",
  medium: "bg-st-single-bg text-st-single border-st-single/25",
  low: "bg-st-tradition-bg text-st-tradition border-st-tradition/25",
  unassessed: "bg-st-neutral-bg text-st-neutral border-st-neutral/25",
};

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.sources.title, description: dict.sources.lead, alternates: languageAlternates("/sources") };
}

function host(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export default async function SourcesPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const sources = await getSources();
  const groups = ORDER.map((r) => ({ reliability: r, items: sources.filter((s) => s.reliability === r) })).filter((g) => g.items.length > 0);

  return (
    <>
      <PageIntro eyebrow={dict.nav.about} title={dict.sources.title} lead={dict.sources.lead}>
        <p className="mt-5 text-[0.95rem] font-semibold text-ink-soft">{dict.sources.count(sources.length)}</p>
      </PageIntro>
      <div className="container-page py-10">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ORDER.map((r) => (
            <div key={r} className="rounded-xl border border-line bg-surface p-4">
              <dt>
                <a href={`#${r}`} className={`inline-flex rounded-full border px-2.5 py-0.5 text-[0.8rem] font-semibold no-underline ${TONE[r]}`}>
                  {dict.sources.reliabilityLabels[r]}
                </a>
                <span className="ml-2 text-[0.85rem] font-semibold text-ink-mute" lang="en">{sources.filter((s) => s.reliability === r).length}</span>
              </dt>
              <dd className="mt-2 text-[0.92rem] text-ink-soft">{dict.sources.reliabilityBody[r]}</dd>
            </div>
          ))}
        </dl>

        {groups.map((g) => (
          <section key={g.reliability} id={g.reliability} aria-labelledby={`h-${g.reliability}`} className="mt-12 scroll-mt-6">
            <h2 id={`h-${g.reliability}`} className="text-[1.5rem]">
              {dict.sources.reliability}: {dict.sources.reliabilityLabels[g.reliability]}
            </h2>
            <div className="rule-brass mt-3" />
            <ul className="mt-5 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
              {g.items.map((s) => {
                const url = safeHttpUrl(s.url);
                return (
                  <li key={s.id} className="grid gap-x-6 gap-y-1 px-5 py-4 [overflow-wrap:anywhere] md:grid-cols-[6.5rem_minmax(0,1fr)_13rem]">
                    <p className="font-mono text-[0.78rem] text-ink-mute md:pt-1" lang="en">{s.code}</p>
                    <div className="min-w-0" lang="en">
                      <p className="font-semibold">
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet">
                            {s.title}
                            <ExternalIcon size={13} className="ml-1 inline-block align-[-1px] text-ink-mute" />
                            <span className="sr-only" lang={locale}> ({dict.common.external})</span>
                          </a>
                        ) : (
                          s.title
                        )}
                      </p>
                      <p className="text-[0.88rem] text-ink-mute">
                        {[s.publisher, host(s.url)].filter((v, i, all) => v && !(i === 1 && all[0]?.includes(v))).join(" · ")}
                      </p>
                      {s.coverage && <p className="mt-1.5 text-[0.92rem] text-ink-soft">{s.coverage}</p>}
                      {s.reliability_reason && <p className="mt-1 text-[0.88rem] text-ink-mute">{s.reliability_reason}</p>}
                      {s.lists_temples && s.temple_list_note && (
                        <p className="mt-1 text-[0.88rem] text-grove"><span lang={locale}>{dict.sources.listsTemples}: </span>{s.temple_list_note}</p>
                      )}
                    </div>
                    <dl className="text-[0.85rem] text-ink-soft md:pt-0.5">
                      <div className="flex gap-1.5"><dt className="text-ink-mute">{dict.sources.policy}:</dt><dd className="font-medium">{dict.sources.policyLabels[s.use_policy]}</dd></div>
                      <div className="flex gap-1.5"><dt className="text-ink-mute">{dict.sources.language}:</dt><dd lang="en">{s.language_codes.join(", ") || "–"}</dd></div>
                      {s.accessed_on && <div className="flex gap-1.5 text-ink-mute" lang="en"><dd>{s.accessed_on}</dd></div>}
                    </dl>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
