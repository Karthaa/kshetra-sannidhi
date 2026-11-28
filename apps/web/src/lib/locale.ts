import { lang } from "next/root-params";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

/** The locale of the current request, read from the `[lang]` root segment. */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  return isLocale(value) ? value : defaultLocale;
}
