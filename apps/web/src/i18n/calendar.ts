import type { Locale } from "./config";
import { calendarEn, type CalendarStrings } from "./calendar.en";
import { calendarMl } from "./calendar.ml";

export function calendarStrings(locale: Locale): CalendarStrings {
  return locale === "ml" ? calendarMl : calendarEn;
}
export type { CalendarStrings };
