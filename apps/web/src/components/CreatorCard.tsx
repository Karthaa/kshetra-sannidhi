import { Coffee } from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { creator } from "@/lib/creator";

/**
 * Who founded the project: portrait, name, the founder credit, LinkedIn and GitHub.
 * `large` is the version on the home page; `locale` adds a "Buy me a coffee" link.
 */
export function CreatorCard({ dict, large = false, locale }: { dict: Dictionary; large?: boolean; locale?: Locale }) {
  const t = dict.ui.support;
  const link = "link-quiet inline-flex min-h-9 items-center";
  const size = large ? "h-28 w-28 md:h-32 md:w-32" : "h-[4.5rem] w-[4.5rem]";
  return (
    <div className={`flex items-start ${large ? "gap-5 md:gap-7" : "gap-4"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small local file at two fixed sizes */}
      <img
        src={creator.portrait.src}
        srcSet={`${creator.portrait.src} 1x, ${creator.portrait.src2x} 2x`}
        width={large ? 128 : 72}
        height={large ? 128 : 72}
        alt={t.portraitAlt}
        loading="lazy"
        decoding="async"
        className={`${size} shrink-0 rounded-full border border-line bg-sunken object-cover`}
      />
      <div className="min-w-0">
        <p className={`font-display leading-snug ${large ? "text-[1.6rem] md:text-[1.9rem]" : "text-[1.18rem]"}`} lang="en">{creator.name}</p>
        <p className={`mt-0.5 text-ink-soft ${large ? "text-[1.05rem]" : "text-[0.95rem]"}`}>{t.role}</p>
        <ul className="mt-1 flex flex-wrap items-center gap-x-5 text-[0.93rem] text-ink-soft">
          <li><a href={creator.linkedin} target="_blank" rel="me noopener noreferrer" className={link} lang="en">LinkedIn</a></li>
          <li><a href={creator.github} target="_blank" rel="me noopener noreferrer" className={link} lang="en">GitHub</a></li>
          {locale && (
            <li>
              <Link href={`/${locale}/support`} className={`${link} gap-1.5`}>
                <Coffee size={16} aria-hidden="true" />{t.footerLink}
              </Link>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
