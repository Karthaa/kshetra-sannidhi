"use client";

import { Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { SearchStrings } from "@/lib/nav";
import { SearchCombobox } from "./SearchCombobox";

/** The search entry in the header. Opens a sheet from the top; "/" opens it from anywhere. */
export function SearchLauncher({ locale, t }: { locale: Locale; t: SearchStrings }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);

  const open = useCallback(() => {
    if (dialog.current?.open) return;
    setMounted(true);
    dialog.current?.showModal();
  }, []);
  const close = useCallback(() => dialog.current?.close(), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      open();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="/"
        className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius-control)] text-ink transition-colors duration-[var(--duration-fast)] hover:bg-brand/8 2xl:border 2xl:border-line-strong 2xl:bg-surface/70 2xl:pl-3 2xl:pr-2 2xl:text-ink-mute 2xl:hover:border-ink-mute 2xl:hover:bg-surface"
      >
        <Search size={20} aria-hidden="true" />
        <span className="sr-only 2xl:not-sr-only 2xl:pr-6 2xl:text-[0.95rem]">{t.title}</span>
        <kbd aria-hidden="true" className="hidden rounded border border-line-strong bg-page px-1.5 font-sans text-[0.78rem] leading-5 text-ink-mute 2xl:inline">/</kbd>
      </button>

      <dialog
        ref={dialog}
        className="sheet sheet-top"
        aria-label={t.title}
        onClose={() => setMounted(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="container-page py-5 md:py-8">
          <div className="mx-auto flex max-w-3xl items-start gap-2">
            <div className="min-w-0 flex-1">
              {mounted && <SearchCombobox locale={locale} t={t} size="lg" autoFocus overlay={false} onNavigate={close} />}
              <p className="mt-3 text-[0.9rem] text-ink-mute">{t.hint}</p>
            </div>
            <button type="button" className="icon-btn mt-1.5 shrink-0" aria-label={t.close} onClick={close}>
              <X size={22} aria-hidden="true" />
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
