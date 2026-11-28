import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { InfoIcon } from "./icons";

export function PreviewBanner({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <aside aria-label={dict.preview.title} className="border-b border-brass/30 bg-brass-soft/70 text-ink">
      <div className="container-page flex items-start gap-3 py-2.5 text-[0.9rem]">
        <InfoIcon size={18} className="mt-1 shrink-0 text-brass" />
        <p>
          <strong className="font-semibold">{dict.preview.title}.</strong>{" "}
          <span className="md:hidden">{dict.preview.short}</span>
          <span className="hidden md:inline">{dict.preview.body}</span>{" "}
          <Link href={`/${locale}/about`} className="link-quiet font-semibold whitespace-nowrap">{dict.preview.more}</Link>
        </p>
      </div>
    </aside>
  );
}
