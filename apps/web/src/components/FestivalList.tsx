import { Repeat } from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { localText, siteName } from "@/lib/format";
import type { FestivalListing } from "@/lib/types";

/**
 * Festivals as a plain list. Each name opens the festival's own page.
 * Timing is always the source's own wording, never a date we worked out.
 */
export function FestivalList({
  items, locale, dict, showPlace = true, columns = true, level = "h3",
}: {
  items: FestivalListing[];
  locale: Locale;
  dict: Dictionary;
  /** Leave the place out where the page is already about that place. */
  showPlace?: boolean;
  columns?: boolean;
  level?: "h3" | "h4";
}) {
  const Heading = level;
  return (
    <ul className={columns ? "grid gap-x-14 md:grid-cols-2" : "max-w-[68ch]"}>
      {items.map((f) => {
        const where = siteName(f.site, locale);
        return (
          <li key={f.id} className="border-t border-line py-4">
            <Heading className="font-display text-[1.14rem] font-medium leading-snug">
              <Link href={`/${locale}/festivals/${f.slug}`} className="link-quiet">{localText(f.name_en, f.name_local, locale)}</Link>
            </Heading>
            {f.timing_text && (
              <p className="mt-1 flex items-start gap-1.5 text-[0.95rem] text-ink-soft">
                <Repeat size={14} aria-hidden="true" className="mt-[0.32rem] shrink-0 text-accent" />
                <span lang="en">{f.timing_text}</span>
              </p>
            )}
            {showPlace && (
              <p className="mt-1.5 text-[0.92rem]">
                <span className="text-ink-mute">{dict.festivals.at} </span>
                <Link href={`/${locale}/temples/${f.site.slug}`} className="link-quiet font-semibold" lang={where.lang}>{where.text}</Link>
                <span className="text-ink-mute">, {localText(f.site.district_name_en, f.site.district_name_local, locale)}</span>
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
