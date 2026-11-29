"use server";

import { answerPirannal, FIRST_YEAR, isPlaceCode, readDate, todayIst } from "@/lib/calendar";
import type { PirannalResult } from "@/lib/calendar-types";

/**
 * The Pirannal Finder. A date of birth is used for this one answer and kept nowhere: it is not
 * stored, logged or put in an address. The answer is a calculation, shown as one.
 */
export async function findPirannal(input: unknown): Promise<PirannalResult> {
  if (!input || typeof input !== "object") return { ok: false, error: "invalid" };
  const i = input as Record<string, unknown>;
  if (!isPlaceCode(i.place)) return { ok: false, error: "invalid" };
  const today = await todayIst();

  try {
    if (i.mode === "star") {
      const star = Number(i.star), month = Number(i.month);
      if (!Number.isInteger(star) || star < 1 || star > 27) return { ok: false, error: "star" };
      if (!Number.isInteger(month) || month < 1 || month > 12) return { ok: false, error: "month" };
      return { ok: true, answer: answerPirannal({ star, month, place: i.place }, today) };
    }
    if (i.mode === "birth") {
      const date = readDate(i.birthDate);
      if (!date || date > today || Number(date.slice(0, 4)) < FIRST_YEAR) return { ok: false, error: "date" };
      let time: string | undefined;
      if (i.birthTime !== undefined && i.birthTime !== null && i.birthTime !== "") {
        if (typeof i.birthTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(i.birthTime)) return { ok: false, error: "time" };
        time = i.birthTime;
      }
      return { ok: true, answer: answerPirannal({ birthDate: date, birthTime: time, place: i.place }, today) };
    }
    return { ok: false, error: "invalid" };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}
