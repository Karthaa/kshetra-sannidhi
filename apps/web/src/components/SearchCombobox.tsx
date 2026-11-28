"use client";

import { CalendarDays, MapPin, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { SearchStrings } from "@/lib/nav";
import { rankEntries, type SearchEntry } from "@/lib/search";
import { LampMark, TypeMark } from "./icons";

// One index for every search box on the page, fetched the first time one is used.
let indexRequest: Promise<SearchEntry[]> | null = null;
function loadIndex(locale: Locale): Promise<SearchEntry[]> {
  indexRequest ??= fetch(`/${locale}/search-index.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`search index ${r.status}`);
      return r.json() as Promise<SearchEntry[]>;
    })
    .catch((e) => {
      indexRequest = null;
      throw e;
    });
  return indexRequest;
}

interface Option {
  id: string;
  href: string | null;
  entry: SearchEntry | null;
}

function hrefOf(locale: Locale, e: SearchEntry): string {
  if (e.kind === "site") return `/${locale}/temples/${e.slug}`;
  if (e.kind === "district") return `/${locale}/districts/${e.slug}`;
  if (e.kind === "festival") return `/${locale}/temples/${e.siteSlug}#festivals`;
  return `/${locale}/deities/${e.slug}`;
}

/**
 * Search with suggestions. It is an ordinary GET form first: with no script, or
 * if the suggestion index cannot be loaded, Enter still searches the full record.
 */
export function SearchCombobox({
  locale, t, defaultValue = "", size = "md", autoFocus = false, overlay = true, onNavigate,
}: {
  locale: Locale;
  t: SearchStrings;
  defaultValue?: string;
  size?: "md" | "lg";
  autoFocus?: boolean;
  /** When true the suggestions float over the page; otherwise they push content down (used inside the search sheet). */
  overlay?: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const uid = useId();
  const listId = `${uid}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(defaultValue);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const groups = useMemo(() => (entries ? rankEntries(query, entries) : []), [query, entries]);
  const trimmed = query.trim();
  const options: Option[] = useMemo(() => {
    const out: Option[] = [];
    for (const g of groups) for (const e of g.items) out.push({ id: `${uid}-${e.kind}-${e.slug}`, href: hrefOf(locale, e), entry: e });
    if (trimmed) out.push({ id: `${uid}-all`, href: null, entry: null });
    return out;
  }, [groups, trimmed, uid, locale]);
  const suggestionCount = options.filter((o) => o.entry).length;
  const showList = open && trimmed.length >= 2;

  function ensureIndex() {
    if (entries || failed) return;
    loadIndex(locale).then(setEntries, () => setFailed(true));
  }

  function go(option: Option | undefined) {
    const target = option?.href ?? (trimmed ? `/${locale}/search?q=${encodeURIComponent(trimmed)}` : `/${locale}/search`);
    setOpen(false);
    setActive(-1);
    onNavigate?.();
    router.push(target);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!showList || options.length === 0) {
        setOpen(true);
        return;
      }
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + options.length + (i < 0 && step < 0 ? 1 : 0)) % options.length);
    } else if (e.key === "Escape" && showList) {
      // First Escape closes the suggestions; a second one is left to the surrounding sheet.
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setActive(-1);
    } else if (e.key === "Enter" && active >= 0 && options[active]) {
      e.preventDefault();
      go(options[active]);
    }
  }

  const status = failed ? t.unavailable : !showList || !entries ? "" : suggestionCount === 0 ? t.none : suggestionCount === 1 ? t.countOne : t.countMany.replace("{n}", String(suggestionCount));
  const large = size === "lg";
  const indexById = new Map(options.map((o, i) => [o.id, i]));

  return (
    <form
      action={`/${locale}/search`}
      method="get"
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        go(undefined);
      }}
    >
      <div className="flex w-full gap-2">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">{t.label}</span>
          <Search size={large ? 21 : 19} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" />
          <input
            ref={inputRef}
            type="search"
            name="q"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 && options[active] ? options[active].id : undefined}
            value={query}
            placeholder={t.placeholder}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            // Focus is moved here only when the reader has just asked for the search sheet.
            autoFocus={autoFocus}
            className={`field pl-11 ${large ? "min-h-[3.5rem] text-[1.06rem] shadow-card" : ""}`}
            onFocus={() => {
              ensureIndex();
              setOpen(true);
            }}
            onBlur={() => {
              setOpen(false);
              setActive(-1);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(-1);
              ensureIndex();
            }}
            onKeyDown={onKeyDown}
          />
        </label>
        <button type="submit" className={`btn btn-primary shrink-0 ${large ? "min-h-[3.5rem] px-6" : ""}`}>{t.submit}</button>
      </div>

      <p role="status" className={overlay || !status || suggestionCount > 0 ? "sr-only" : "mt-3 text-[0.92rem] text-ink-mute"}>{status}</p>

      <ul
        id={listId}
        role="listbox"
        aria-label={t.label}
        hidden={!showList || options.length === 0}
        className={`${overlay ? "pop-in absolute inset-x-0 top-full z-30 mt-2 max-h-[min(26rem,60vh)] overflow-y-auto rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-float" : "mt-3 border-t border-line pt-2"}`}
        // Keep focus in the input while an option is being pressed.
        onMouseDown={(e) => e.preventDefault()}
      >
        {groups.map((g) => (
          <li key={g.kind} role="presentation">
            <p className="px-3 pb-1 pt-2.5 text-[0.8rem] font-semibold text-ink-mute" aria-hidden="true">{t.groups[g.kind]}</p>
            <ul role="group" aria-label={t.groups[g.kind]}>
              {g.items.map((e) => {
                const index = indexById.get(`${uid}-${e.kind}-${e.slug}`) ?? -1;
                const option = options[index];
                const first = locale === "ml" && e.ml ? { text: e.ml, lang: "ml" } : { text: e.en, lang: "en" };
                const second = locale === "ml" ? (e.ml ? e.en : null) : e.ml;
                const sub = e.kind === "site" || e.kind === "festival" ? (locale === "ml" ? e.whereMl : e.whereEn) : (e.count === 1 ? t.placesOne : t.placesMany.replace("{n}", String(e.count ?? 0)));
                return (
                  <li
                    key={option.id}
                    id={option.id}
                    role="option"
                    aria-selected={active === index}
                    className={`flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 ${active === index ? "bg-brand-soft" : "hover:bg-sunken"}`}
                    onClick={() => go(option)}
                    onMouseEnter={() => setActive(index)}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sunken text-brand" aria-hidden="true">
                      {e.kind === "site" ? <TypeMark type={e.type ?? "temple"} size={20} /> : e.kind === "district" ? <MapPin size={17} /> : e.kind === "festival" ? <CalendarDays size={17} /> : <LampMark size={20} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink" lang={first.lang}>
                        {first.text}
                        {second && <span className="ml-2 font-normal text-ink-mute" lang={locale === "ml" ? "en" : "ml"}>{second}</span>}
                      </span>
                      <span className="block truncate text-[0.86rem] text-ink-mute">{sub}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
        {trimmed && (
          <li
            id={`${uid}-all`}
            role="option"
            aria-selected={active === options.length - 1}
            className={`mt-1 flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 font-semibold text-brand ${groups.length ? "border-t border-line" : ""} ${active === options.length - 1 ? "bg-brand-soft" : "hover:bg-sunken"}`}
            onClick={() => go(options[options.length - 1])}
            onMouseEnter={() => setActive(options.length - 1)}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center" aria-hidden="true"><Search size={17} /></span>
            <span className="min-w-0 truncate">{t.seeAll.replace("{q}", trimmed)}</span>
          </li>
        )}
      </ul>
    </form>
  );
}
