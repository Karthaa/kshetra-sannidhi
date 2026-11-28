import type { Metadata } from "next";
import { PageIntro } from "@/components/Section";
import { ExternalLink } from "lucide-react";
import { getDictionary } from "@/i18n";
import { getSources } from "@/lib/data";
import { safeHttpUrl } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";
import type { Reliability } from "@/lib/types";

const ORDER: Reliability[] = ["high", "medium", "low", "unassessed"];
const TONE: Record<Reliability, string> = {
  high: "bg-brand-soft text-brand",
  medium: "bg-sunken text-ink-soft",
  low: "bg-accent-soft text-ink-soft",
  unassessed: "border border-line-strong text-ink-soft",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/sources", { title: dict.sources.title, description: dict.sources.lead });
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
      <PageIntro
        title={dict.sources.title}
        lead={dict.sources.lead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/about`, label: dict.ui.nav.about }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      >
        <p className="tabular mt-5 text-[0.95rem] font-semibold text-ink-soft">{dict.sources.count(sources.length)}</p>
      </PageIntro>
      <div className="container-page py-10 md:py-12">
        <dl className="grid gap-x-10 border-b border-line md:grid-cols-2">
          {ORDER.map((r) => (
            <div key={r} className="grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[10rem_1fr]">
              <dt className="flex items-center gap-2">
                <a href={`#${r}`} className={`inline-flex min-h-8 items-center rounded-md px-2 text-[0.84rem] font-semibold no-underline hover:underline ${TONE[r]}`}>
                  {dict.sources.reliabilityLabels[r]}
                </a>
                <span className="tabular text-[0.88rem] font-semibold text-ink-mute" lang="en">{sources.filter((s) => s.reliability === r).length}</span>
              </dt>
              <dd className="text-[0.95rem] text-ink-soft">{dict.sources.reliabilityBody[r]}</dd>
            </div>
          ))}
        </dl>

        {groups.map((g) => (
          <section key={g.reliability} id={g.reliability} aria-labelledby={`h-${g.reliability}`} className="mt-14 scroll-mt-24">
            <h2 id={`h-${g.reliability}`} className="h-section">
              {dict.sources.reliability}: {dict.sources.reliabilityLabels[g.reliability]}
            </h2>
            <ul className="mt-5 border-y border-line">
              {g.items.map((s) => {
                const url = safeHttpUrl(s.url);
                return (
                  <li key={s.id} className="grid gap-x-6 gap-y-1 border-t border-line py-4 [overflow-wrap:anywhere] first:border-t-0 md:grid-cols-[6.5rem_minmax(0,1fr)_13rem]">
                    <p className="font-mono text-[0.78rem] text-ink-mute md:pt-1" lang="en">{s.code}</p>
                    <div className="min-w-0" lang="en">
                      <p className="font-semibold">
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet">
                            {s.title}
                            <ExternalLink size={13} aria-hidden="true" className="ml-1 inline-block align-[-1px] text-ink-mute" />
                            <span className="sr-only" lang={locale}> ({dict.common.external})</span>
                          </a>
                        ) : (
                          s.title
                        )}
                      </p>
                      <p className="text-[0.88rem] text-ink-mute">
                        {[s.publisher, host(s.url)].filter((v, i, all) => v && !(i === 1 && all[0]?.includes(v))).join(", ")}
                      </p>
                      {s.coverage && <p className="mt-1.5 text-[0.92rem] text-ink-soft">{s.coverage}</p>}
                      {s.reliability_reason && <p className="mt-1 text-[0.88rem] text-ink-mute">{s.reliability_reason}</p>}
                      {s.lists_temples && s.temple_list_note && (
                        <p className="mt-1 text-[0.88rem] text-brand-mid"><span lang={locale}>{dict.sources.listsTemples}: </span>{s.temple_list_note}</p>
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
