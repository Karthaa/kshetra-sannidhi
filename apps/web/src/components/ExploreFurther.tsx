import { ExternalLink } from "lucide-react";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { safeHttpUrl } from "@/lib/format";
import type { PublicResource } from "@/lib/types";
import { VideoPlayer } from "./VideoPlayer";

/** A publication date only as precisely as it was recorded. */
function published(iso: string, precision: PublicResource["published_precision"], locale: Locale): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  const options: Intl.DateTimeFormatOptions =
    precision === "year" ? { year: "numeric" } : precision === "month" ? { year: "numeric", month: "long" } : { year: "numeric", month: "long", day: "numeric" };
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", { ...options, timeZone: "UTC" }).format(d);
}

function minutes(seconds: number, locale: Locale): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return locale === "ml" ? `${m} മിനിറ്റ്` : `${m} min`;
}

/**
 * "Explore further": outside material an editor approved for this record, kept apart from the
 * statements and their sources. Each item is credited to its creator and links to the original.
 * A video plays here only when the reader presses play, and only where its provider allows it.
 */
export function ExploreFurther({ resources, locale, dict, headingClass }: { resources: PublicResource[]; locale: Locale; dict: Dictionary; headingClass: string }) {
  if (resources.length === 0) return null;
  const u = dict.ui.record;
  return (
    <section aria-labelledby="explore">
      <h2 id="explore" className={headingClass}>{u.explore}</h2>
      <p className="measure mt-2 text-ink-soft">{u.exploreLead}</p>
      <ul className="mt-5 max-w-[68ch] border-y border-line">
        {resources.map((r) => {
          const url = safeHttpUrl(r.url);
          const creatorUrl = safeHttpUrl(r.creator_url);
          const date = r.published_on ? published(r.published_on, r.published_precision, locale) : "";
          const facts = [u.exploreKinds[r.kind] ?? r.kind, date, r.duration_seconds ? minutes(r.duration_seconds, locale) : ""].filter(Boolean);
          const playable = r.kind === "video" && r.provider === "youtube" && r.embed_allowed === true && r.provider_ref;
          return (
            <li key={r.id} className="border-t border-line py-4 first:border-t-0">
              <p className="text-[0.84rem] font-semibold uppercase tracking-[0.04em] text-ink-mute">{facts.join(" · ")}</p>
              <p className="mt-1 font-semibold" lang={r.title_language ?? undefined}>
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet">
                    {r.title}
                    <ExternalLink size={14} aria-hidden="true" className="ml-1 inline align-[-2px]" />
                    <span className="sr-only"> ({dict.common.external})</span>
                  </a>
                ) : (
                  r.title
                )}
              </p>
              <p className="mt-0.5 text-[0.94rem] text-ink-soft">
                {r.creator_name ? (
                  <>
                    {u.exploreBy}{" "}
                    {creatorUrl ? (
                      <a href={creatorUrl} target="_blank" rel="noopener noreferrer nofollow" className="link-quiet">{r.creator_name}</a>
                    ) : (
                      r.creator_name
                    )}
                  </>
                ) : (
                  r.publisher_name && <>{u.explorePublishedBy} {r.publisher_name}</>
                )}
                {r.creator_name && r.publisher_name && r.publisher_name !== r.creator_name && <>, {r.publisher_name}</>}
                {r.licence && <span className="text-ink-mute"> · {r.licence}</span>}
              </p>
              {r.relevance === "covers_in_part" && <p className="mt-0.5 text-[0.88rem] text-ink-mute">{u.explorePartly}</p>}
              {r.nature === "promotional" && <p className="mt-0.5 text-[0.88rem] text-ink-mute">{u.explorePromotional}</p>}
              {playable && (
                <VideoPlayer videoId={r.provider_ref!} labels={{ play: u.explorePlay, note: u.explorePlayNote, player: u.explorePlayerTitle(r.title) }} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
