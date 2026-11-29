import type { CalendarStrings } from "@/i18n/calendar.en";
import type { Locale } from "@/i18n/config";
import { CONVENTION, place, type PlaceCode } from "@/lib/calendar";

/** How the values were reached, in full, wherever calculated values are shown. */
export function CalendarMethod({ t, code, locale }: { t: CalendarStrings; code: PlaceCode; locale: Locale }) {
  const p = place(code);
  const m = t.methodRows;
  const rows: [string, string][] = [
    [m.convention, m.conventionBody(CONVENTION.code)],
    [m.library, m.libraryBody(CONVENTION.library)],
    [m.place, m.placeBody(locale === "ml" ? p.nameMl : p.nameEn, p.latitude.toFixed(4), p.longitude.toFixed(4))],
    [m.sunrise, m.sunriseBody],
    [m.month, m.monthBody],
    [m.checked, m.checkedBody],
    [m.notShown, m.notShownBody],
  ];
  return (
    <section aria-labelledby="calendar-method" className="mt-16 grid gap-x-14 gap-y-4 lg:grid-cols-[0.6fr_1.4fr]">
      <div>
        <h2 id="calendar-method" className="h-sub">{t.methodTitle}</h2>
        <p className="mt-2 text-[0.92rem] text-ink-mute">{t.draftNames}</p>
      </div>
      <dl className="border-b border-line">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-x-4 gap-y-1 border-t border-line py-3.5 sm:grid-cols-[11rem_1fr]">
            <dt className="font-semibold">{k}</dt>
            <dd className="min-w-0 text-[0.96rem] text-ink-soft">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
