import type { Dictionary } from "@/i18n";
import { creator } from "@/lib/creator";

/** A small, quiet note of who makes the project. The portrait stays small on purpose. */
export function CreatorCard({ dict }: { dict: Dictionary }) {
  const t = dict.ui.support;
  const link = "link-quiet inline-flex min-h-9 items-center";
  return (
    <div className="flex items-start gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small local file at two fixed sizes */}
      <img
        src={creator.portrait.src}
        srcSet={`${creator.portrait.src} 1x, ${creator.portrait.src2x} 2x`}
        width={72}
        height={72}
        alt={t.portraitAlt}
        loading="lazy"
        decoding="async"
        className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-full border border-line bg-sunken object-cover"
      />
      <div className="min-w-0">
        <p className="font-display text-[1.18rem] leading-snug" lang="en">{creator.name}</p>
        <p className="mt-0.5 text-[0.95rem] text-ink-soft">{t.role}</p>
        <ul className="mt-1 flex flex-wrap gap-x-5 text-[0.93rem] text-ink-soft">
          <li><a href={creator.linkedin} target="_blank" rel="me noopener noreferrer" className={link} lang="en">LinkedIn</a></li>
          <li><a href={creator.github} target="_blank" rel="me noopener noreferrer" className={link} lang="en">GitHub</a></li>
          <li><a href={`mailto:${creator.email}`} className={`${link} break-all`} lang="en" aria-label={`${t.email}: ${creator.email}`}>{creator.email}</a></li>
        </ul>
      </div>
    </div>
  );
}
