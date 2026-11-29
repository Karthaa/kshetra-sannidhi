import type { Locale } from "./config";
import { listedEn, type ListedStrings } from "./listed.en";
import { listedMl } from "./listed.ml";

export function listedStrings(locale: Locale): ListedStrings {
  return locale === "ml" ? listedMl : listedEn;
}
export type { ListedStrings };
