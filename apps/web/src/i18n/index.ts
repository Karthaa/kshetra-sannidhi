import { en, type Dictionary } from "./en";
import { ml } from "./ml";
import type { Locale } from "./config";

const dictionaries: Record<Locale, Dictionary> = { en, ml };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export type { Dictionary };
