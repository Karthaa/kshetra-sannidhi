// Civil dates in IST as 'YYYY-MM-DD' strings; instants as millisecond timestamps (UTC).
export const IST_OFFSET_MS = 330 * 60_000;
export const DAY_MS = 86_400_000;

export const istMidnight = (date: string): number => Date.parse(`${date}T00:00:00Z`) - IST_OFFSET_MS;
export const addDays = (date: string, n: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
export const istDateOf = (ms: number): string => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
/** 'HH:MM' in IST, rounded to the nearest minute. */
export const istClock = (ms: number): string => new Date(Math.round((ms + IST_OFFSET_MS) / 60_000) * 60_000).toISOString().slice(11, 16);
export const weekdayIndex = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Nazhika and vinazhika after a reference instant (1 nazhika = 24 min, 1 vinazhika = 24 s). */
export function nazhika(fromMs: number, toMs: number): { nazhika: number; vinazhika: number; text: string } {
  const vin = Math.round((toMs - fromMs) / 24_000);
  const n = Math.floor(vin / 60), v = vin - n * 60;
  return { nazhika: n, vinazhika: v, text: `${n}-${String(v).padStart(2, '0')}` };
}
