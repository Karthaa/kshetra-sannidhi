"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { NavGroup } from "@/lib/nav";
import { LanguageSwitch } from "./LanguageSwitch";

function within(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function groupActive(pathname: string, g: NavGroup): boolean {
  return within(pathname, g.href) || !!g.children?.some((c) => within(pathname, c.href));
}

/** The full navigation, shown from the `xl` width. Two entries open a short menu. */
export function DesktopNav({ groups, label }: { groups: NavGroup[]; label: string }) {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState<number | null>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    if (open === null) return;
    function onPointer(e: PointerEvent) {
      if (!nav.current?.contains(e.target as Node)) setOpen(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(null);
      nav.current?.querySelector<HTMLButtonElement>(`button[data-menu="${open}"]`)?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "nav-item inline-flex h-11 items-center gap-1 whitespace-nowrap rounded-[var(--radius-control)] font-semibold no-underline transition-colors duration-[var(--duration-fast)] hover:bg-brand/8";
  const mark = (on: boolean) => (on ? "text-brand shadow-[inset_0_-2px_0_var(--color-accent-bright)]" : "text-ink-soft hover:text-ink");

  return (
    <nav
      ref={nav}
      aria-label={label}
      className="hidden items-center gap-0.5 xl:flex"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(null);
      }}
    >
      {groups.map((g, i) => {
        const on = groupActive(pathname, g);
        if (!g.children) {
          return (
            <Link key={g.href} href={g.href} aria-current={on ? "page" : undefined} className={`${item} ${mark(on)}`}>
              {g.short ?? g.label}
            </Link>
          );
        }
        const expanded = open === i;
        return (
          <div key={g.href} className="relative">
            <button
              type="button"
              data-menu={i}
              aria-expanded={expanded}
              aria-controls={`nav-menu-${i}`}
              className={`${item} ${mark(on)}`}
              onClick={() => setOpen(expanded ? null : i)}
            >
              {g.label}
              <ChevronDown size={16} aria-hidden="true" className={`transition-transform duration-[var(--duration-base)] ease-[var(--ease-out-soft)] ${expanded ? "rotate-180" : ""}`} />
            </button>
            <div
              id={`nav-menu-${i}`}
              hidden={!expanded}
              className="pop-in absolute left-0 top-full z-40 mt-2 w-[21rem] rounded-[var(--radius-panel)] border border-line bg-surface p-2 shadow-float"
            >
              <ul>
                {g.children.map((c) => (
                  <li key={c.href}>
                    <Link
                      href={c.href}
                      aria-current={pathname === c.href ? "page" : undefined}
                      className="block rounded-[var(--radius-control)] px-3.5 py-2.5 no-underline transition-colors duration-[var(--duration-fast)] hover:bg-sunken aria-[current=page]:bg-brand-soft"
                      onClick={() => setOpen(null)}
                    >
                      <span className="block font-semibold text-ink">{c.label}</span>
                      {c.hint && <span className="block text-[0.88rem] text-ink-mute">{c.hint}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
              {g.hub && (
                <Link href={g.hub.href} className="mt-1 block rounded-[var(--radius-control)] border-t border-line px-3.5 py-3 text-[0.93rem] font-semibold text-brand no-underline hover:bg-sunken" onClick={() => setOpen(null)}>
                  {g.hub.label}
                </Link>
              )}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

/** The drawer used below the `xl` width. Every destination is one tap from here. */
export function MobileMenu({
  groups, locale, labels, contribute,
}: {
  groups: NavGroup[];
  locale: Locale;
  labels: { menu: string; close: string; primary: string; language: string; brand: string; home: string };
  contribute: { href: string; label: string };
}) {
  const pathname = usePathname() ?? "";
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const row = "flex min-h-12 items-center rounded-[var(--radius-control)] px-3 text-[1.02rem] no-underline transition-colors duration-[var(--duration-fast)] hover:bg-sunken aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand";

  return (
    <>
      <button type="button" className="icon-btn xl:hidden" aria-label={labels.menu} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <Menu size={23} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        className="sheet sheet-right"
        aria-label={labels.menu}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-line pl-5 pr-2">
            <span className="font-display text-[1.1rem] font-semibold">{labels.brand}</span>
            <button type="button" className="icon-btn" aria-label={labels.close} onClick={close}>
              <X size={23} aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={labels.primary} className="flex-1 overflow-y-auto overscroll-contain px-2 py-3">
            <ul>
              <li>
                <Link href={`/${locale}`} aria-current={pathname === `/${locale}` ? "page" : undefined} className={`${row} font-semibold`} onClick={close}>{labels.home}</Link>
              </li>
              {groups.map((g) => (
                <li key={g.href} className={g.children ? "mt-2 border-t border-line pt-2" : ""}>
                  <Link href={g.href} aria-current={pathname === g.href && !g.children ? "page" : undefined} className={`${row} font-semibold`} onClick={close}>{g.label}</Link>
                  {g.children && (
                    <ul className="mb-2 ml-3 border-l border-line pl-2">
                      {g.children.filter((c) => c.href !== g.href).map((c) => (
                        <li key={c.href}>
                          <Link href={c.href} aria-current={pathname === c.href ? "page" : undefined} className={`${row} text-ink-soft`} onClick={close}>{c.label}</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-4 py-3">
            <LanguageSwitch current={locale} label={labels.language} />
            <Link href={contribute.href} className="btn btn-primary btn-sm" onClick={close}>{contribute.label}</Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
