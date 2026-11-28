import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { SearchIcon } from "./icons";

export function SearchBox({ locale, dict, defaultValue, large = false }: { locale: Locale; dict: Dictionary; defaultValue?: string; large?: boolean }) {
  return (
    <form action={`/${locale}/temples`} method="get" role="search" className="flex w-full gap-2">
      <label className="relative block flex-1">
        <span className="sr-only">{dict.home.searchLabel}</span>
        <SearchIcon size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" />
        <input
          type="search"
          name="q"
          defaultValue={defaultValue}
          placeholder={dict.home.searchPlaceholder}
          autoComplete="off"
          enterKeyHint="search"
          className={`field pl-11 ${large ? "min-h-[3.4rem] text-[1.05rem] shadow-card" : ""}`}
        />
      </label>
      <button type="submit" className={`btn btn-primary ${large ? "min-h-[3.4rem] px-6" : ""}`}>{dict.home.searchButton}</button>
    </form>
  );
}
