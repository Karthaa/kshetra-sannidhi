"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { locales, localeNames, type Locale } from "@/i18n/config";

function Links({ current, target }: { current: Locale; target: (l: Locale) => string }) {
  return (
    <>
      {locales.map((l) => {
        const active = l === current;
        return (
          <Link
            key={l}
            href={target(l)}
            lang={l}
            hrefLang={l}
            aria-current={active ? "true" : undefined}
            className={`rounded-full px-3 py-1 font-semibold no-underline transition-colors ${active ? "hidden bg-laterite text-white sm:block" : "text-ink-soft hover:text-laterite-deep"}`}
          >
            {localeNames[l]}
          </Link>
        );
      })}
    </>
  );
}

/** Keeps the reader on the same page, with the same filters, in the other language. */
function SamePageLinks({ current }: { current: Locale }) {
  const pathname = usePathname() || `/${current}`;
  const query = useSearchParams().toString();
  const rest = pathname.replace(/^\/(en|ml)(?=\/|$)/, "");
  return <Links current={current} target={(l) => `/${l}${rest}${query ? `?${query}` : ""}`} />;
}

export function LanguageSwitch({ current, label }: { current: Locale; label: string }) {
  return (
    <nav aria-label={label} className="flex items-center rounded-full border border-line-strong bg-surface p-0.5 text-[0.85rem]">
      <Suspense fallback={<Links current={current} target={(l) => `/${l}`} />}>
        <SamePageLinks current={current} />
      </Suspense>
    </nav>
  );
}
