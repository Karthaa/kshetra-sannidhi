"use client";

import { useEffect, useRef, useState } from "react";

export interface SectionLink {
  id: string;
  label: string;
}

/**
 * The list of sections on a long page. It stays under the header while the
 * reader scrolls and marks the section they are in.
 */
export function SectionNav({ items, label }: { items: SectionLink[]; label: string }) {
  const [current, setCurrent] = useState(items[0]?.id ?? "");
  const strip = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const targets = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    if (targets.length === 0) return;
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        const first = items.find((i) => visible.has(i.id));
        if (first) setCurrent(first.id);
      },
      // A section counts as current while it crosses the band just under the sticky bars.
      { rootMargin: "-140px 0px -55% 0px" },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [items]);

  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const box = strip.current;
    if (!el || !box || box.scrollWidth <= box.clientWidth) return;
    box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [current]);

  return (
    <nav aria-label={label} className="glass sticky top-16 z-30 border-b">
      <div className="container-page">
        <ol ref={strip} className="no-scrollbar strip-fade -mx-2 flex gap-1 overflow-x-auto">
          {items.map((i) => {
            const on = i.id === current;
            return (
              <li key={i.id} className="shrink-0">
                <a
                  href={`#${i.id}`}
                  aria-current={on ? "true" : undefined}
                  className={`inline-flex h-12 items-center whitespace-nowrap px-2.5 text-[0.93rem] font-semibold no-underline transition-colors duration-[var(--duration-fast)] ${on ? "text-brand shadow-[inset_0_-2px_0_var(--color-accent-bright)]" : "text-ink-mute hover:text-ink"}`}
                >
                  {i.label}
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
