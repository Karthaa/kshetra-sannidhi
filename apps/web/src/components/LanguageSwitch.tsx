"use client";

import { Languages } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { locales, localeNames, localeShortNames, type Locale } from "@/i18n/config";

function Links({ current, target, onDark, compact }: { current: Locale; target: (l: Locale) => string; onDark: boolean; compact: boolean }) {
  return (
    <>
      {locales.filter((l) => l !== current).map((l) => (
        <Link
          key={l}
          href={target(l)}
          lang={l}
          hrefLang={l}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-2 text-[0.95rem] font-semibold no-underline transition-colors duration-[var(--duration-fast)] ${onDark ? "text-inverse hover:bg-white/10" : "text-ink hover:bg-brand/8"}`}
        >
          <Languages size={17} aria-hidden="true" className={`${compact ? "hidden sm:block" : ""} ${onDark ? "text-inverse-mute" : "text-ink-mute"}`} />
          {compact ? (
            // On a narrow screen the short form is shown; the full name stays in the link's name for screen readers.
            <>
              <span className="sm:hidden">{localeShortNames[l]}</span>
              <span className="sr-only sm:not-sr-only">{localeNames[l]}</span>
            </>
          ) : (
            localeNames[l]
          )}
        </Link>
      ))}
    </>
  );
}

interface SwitchProps {
  current: Locale;
  onDark: boolean;
  compact: boolean;
}

/** Keeps the reader on the same page, with the same filters, in the other language. */
function SamePageLinks({ rest, ...props }: SwitchProps & { rest: string }) {
  const query = useSearchParams().toString();
  return <Links {...props} target={(l) => `/${l}${rest}${query ? `?${query}` : ""}`} />;
}

/**
 * The page address is known before the filters are, so the link is built in two steps.
 * Until the browser has read the filters, the link already leads to the same page.
 */
function SamePathLinks(props: SwitchProps) {
  const pathname = usePathname() || `/${props.current}`;
  const rest = pathname.replace(/^\/(en|ml)(?=\/|$)/, "");
  return (
    <Suspense fallback={<Links {...props} target={(l) => `/${l}${rest}`} />}>
      <SamePageLinks {...props} rest={rest} />
    </Suspense>
  );
}

/** `compact` shortens the label on narrow screens, where the header has room for little more than a glyph. */
export function LanguageSwitch({ current, label, onDark = false, compact = false, className = "" }: { current: Locale; label: string; onDark?: boolean; compact?: boolean; className?: string }) {
  return (
    <nav aria-label={label} className={`flex items-center ${className}`}>
      <Suspense fallback={<Links current={current} onDark={onDark} compact={compact} target={(l) => `/${l}`} />}>
        <SamePathLinks current={current} onDark={onDark} compact={compact} />
      </Suspense>
    </nav>
  );
}
