import { FlaskConical } from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";

export function PreviewBanner({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <aside aria-label={dict.preview.title} className="border-b border-accent-bright/40 bg-accent-soft text-ink">
      <div className="container-page flex items-start gap-2.5 py-2 text-[0.9rem]">
        <FlaskConical size={17} aria-hidden="true" className="mt-[0.2rem] shrink-0 text-accent" />
        <p>
          <strong className="font-semibold">{dict.preview.title}.</strong>{" "}
          <span className="lg:hidden">{dict.preview.short}</span>
          <span className="hidden lg:inline">{dict.preview.body}</span>{" "}
          <Link href={`/${locale}/about/methodology`} className="link-quiet whitespace-nowrap font-semibold">{dict.preview.more}</Link>
        </p>
      </div>
    </aside>
  );
}
