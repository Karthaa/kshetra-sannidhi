import type { Locale } from "./config";
import { deskEn, type DeskStrings } from "./desk.en";
import { deskMl } from "./desk.ml";

const strings: Record<Locale, DeskStrings> = { en: deskEn, ml: deskMl };

/** The words of the editor's desk. Loaded by the desk only, never by a public page. */
export function deskStrings(locale: Locale): DeskStrings {
  return strings[locale];
}

export type { DeskStrings };
