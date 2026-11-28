import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

/** Page links for a long list. `hrefFor` builds the address so every filter survives. */
export function Pagination({ page, pages, hrefFor, labels }: { page: number; pages: number; hrefFor: (p: number) => string; labels: { nav: string; previous: string; next: string; page: (n: number) => string } }) {
  if (pages <= 1) return null;
  const cell = "inline-flex h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] px-3 font-semibold no-underline transition-colors duration-[var(--duration-fast)]";
  return (
    <nav aria-label={labels.nav} className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={`${cell} gap-1 text-brand hover:bg-brand-soft`}><ChevronLeft size={18} aria-hidden="true" />{labels.previous}</Link>
      ) : (
        <span className={`${cell} gap-1 text-line-strong`} aria-disabled="true"><ChevronLeft size={18} aria-hidden="true" />{labels.previous}</span>
      )}
      <ol className="flex items-center gap-1">
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <Link
              href={hrefFor(n)}
              aria-label={labels.page(n)}
              aria-current={n === page ? "page" : undefined}
              className={`${cell} tabular ${n === page ? "bg-brand text-white" : "text-ink-soft hover:bg-brand-soft hover:text-brand"}`}
            >
              {n}
            </Link>
          </li>
        ))}
      </ol>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={`${cell} gap-1 text-brand hover:bg-brand-soft`}>{labels.next}<ChevronRight size={18} aria-hidden="true" /></Link>
      ) : (
        <span className={`${cell} gap-1 text-line-strong`} aria-disabled="true">{labels.next}<ChevronRight size={18} aria-hidden="true" /></span>
      )}
    </nav>
  );
}
