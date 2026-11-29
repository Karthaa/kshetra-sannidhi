// Plain shapes for the calendar, safe to pass from the server to the browser.

export interface CalendarPlace {
  code: "thrissur" | "thiruvananthapuram" | "kasaragod";
  nameEn: string;
  nameMl: string;
  latitude: number;
  longitude: number;
}

export interface CalendarElement {
  number: number;
  nameEn: string;
  nameMl: string | null;
  /** When it ends, as IST clock time, on endDate */
  endIst: string;
  endDate: string;
  /** End counted from this day's sunrise, in nazhika and vinazhika */
  endNazhika: string;
}

export interface CalendarDay {
  date: string;
  weekday: { en: string; ml: string };
  malayalam: { year: number; month: number; monthEn: string; monthMl: string; day: number; ruleDiffers: boolean };
  sunrise: string;
  sunset: string;
  tithi: CalendarElement;
  nakshatra: CalendarElement;
  yoga: CalendarElement;
  karana: CalendarElement;
  all: Record<"tithi" | "nakshatra" | "yoga" | "karana", CalendarElement[]>;
  /** Elements that begin and end between this sunrise and the next */
  skipped: (CalendarElement & { kind: "tithi" | "nakshatra" | "yoga" })[];
}

export interface CalendarMonth {
  month: string;
  place: CalendarPlace;
  days: CalendarDay[];
}

export interface PirannalMonth {
  year: number;
  month: number;
  monthEn: string;
  monthMl: string;
  first: string;
  last: string;
  /** Days of the month whose sunrise falls in the star */
  atSunrise: string[];
  /** Every stretch of the star within the month */
  runs: { fromDate: string; fromIst: string; toDate: string; toIst: string }[];
}

export type PirannalAnswer =
  | {
      kind: "found";
      from: "birth" | "chosen";
      star: number;
      starEn: string;
      starMl: string;
      month: number;
      monthEn: string;
      monthMl: string;
      months: PirannalMonth[];
    }
  | {
      kind: "need_time";
      stars: { star: number; starEn: string; starMl: string; fromIst: string | null; toIst: string | null }[];
      monthChanges: boolean;
    };

export type PirannalProblem = "invalid" | "star" | "month" | "date" | "time" | "unavailable";
export type PirannalResult = { ok: true; answer: PirannalAnswer } | { ok: false; error: PirannalProblem };
