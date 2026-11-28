import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

type Item =
  | { kind: "page"; n: number; wideOnly: boolean }
  | { kind: "gap"; before: number; narrowOnly: boolean };

/**
 * Which page numbers to offer, in order. A phone has room for three: the first page, the current
 * page and the last. A wider screen also shows the current page's two neighbours, and a page that
 * would otherwise be the only one left out between two shown pages. Each run of pages left out is
 * marked once.
 */
function pageItems(page: number, pages: number): Item[] {
  const all = Array.from({ length: pages }, (_, i) => i + 1);
  const narrow = new Set(pages <= 3 ? all : [1, page, pages]);
  const near = new Set([1, page - 1, page, page + 1, pages]);
  const wide = new Set(all.filter((n) => near.has(n) || (near.has(n - 1) && near.has(n + 1))));
  const items: Item[] = [];
  for (let n = 1; n <= pages; n++) {
    if (narrow.has(n)) {
      items.push({ kind: "page", n, wideOnly: false });
      continue;
    }
    // A run of pages a phone leaves out. The last page is always shown, so the run ends before it.
    let end = n;
    while (!narrow.has(end + 1)) end++;
    const run = all.slice(n - 1, end);
    // A wider screen shows the pages of the run that sit next to the current page. What it leaves
    // out is one unbroken stretch, so one mark covers it. When it leaves nothing out, only a phone needs the mark.
    let marked = run.every((m) => wide.has(m));
    if (marked) items.push({ kind: "gap", before: n, narrowOnly: true });
    for (const m of run) {
      if (wide.has(m)) {
        items.push({ kind: "page", n: m, wideOnly: true });
      } else if (!marked) {
        items.push({ kind: "gap", before: m, narrowOnly: false });
        marked = true;
      }
    }
    n = end;
  }
  return items;
}

/** Page links for a long list. `hrefFor` builds the address so every filter survives. */
export function Pagination({ page, pages, hrefFor, labels }: { page: number; pages: number; hrefFor: (p: number) => string; labels: { nav: string; previous: string; next: string; page: (n: number) => string } }) {
  if (pages <= 1) return null;
  const cell = "inline-flex h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] px-2 font-semibold no-underline transition-colors duration-[var(--duration-fast)] md:px-3";
  // Below 768 px the arrow alone is drawn, and the word stays in the page for screen readers. The row
  // then fits a 320 px screen: five 2.75rem cells and two 1rem marks in the 277 px between the gutters.
  // The Malayalam words are long, so the full row needs the wider breakpoint.
  const word = "sr-only md:not-sr-only";
  return (
    <nav aria-label={labels.nav} className="mt-10 flex flex-wrap items-center justify-center gap-0.5 md:gap-1.5">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={`${cell} gap-1 text-brand hover:bg-brand-soft`}><ChevronLeft size={18} aria-hidden="true" /><span className={word}>{labels.previous}</span></Link>
      ) : (
        <span className={`${cell} gap-1 text-line-strong`} aria-disabled="true"><ChevronLeft size={18} aria-hidden="true" /><span className={word}>{labels.previous}</span></span>
      )}
      <ol className="flex items-center md:gap-1">
        {pageItems(page, pages).map((item) =>
          item.kind === "gap" ? (
            <li key={`gap-${item.before}`} aria-hidden="true" className={`w-4 select-none text-center text-ink-mute ${item.narrowOnly ? "md:hidden" : ""}`}>…</li>
          ) : (
            <li key={item.n} className={item.wideOnly ? "hidden md:block" : undefined}>
              <Link
                href={hrefFor(item.n)}
                aria-label={labels.page(item.n)}
                aria-current={item.n === page ? "page" : undefined}
                className={`${cell} tabular ${item.n === page ? "bg-brand text-white" : "text-ink-soft hover:bg-brand-soft hover:text-brand"}`}
              >
                {item.n}
              </Link>
            </li>
          ),
        )}
      </ol>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={`${cell} gap-1 text-brand hover:bg-brand-soft`}><span className={word}>{labels.next}</span><ChevronRight size={18} aria-hidden="true" /></Link>
      ) : (
        <span className={`${cell} gap-1 text-line-strong`} aria-disabled="true"><span className={word}>{labels.next}</span><ChevronRight size={18} aria-hidden="true" /></span>
      )}
    </nav>
  );
}
