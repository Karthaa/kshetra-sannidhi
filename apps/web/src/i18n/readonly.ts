import type { Locale } from "./config";

/** What the contribute page and the editor's desk say while the site runs from its saved copy. */
const STRINGS = {
  en: {
    title: "Sending information opens soon",
    body: "This copy of the site can be read but cannot receive anything yet. The form for sending what you know, and the editor's desk, will open once the site's database is running.",
    meanwhile: "Meanwhile, every record, festival and source on the site can be read as usual.",
    browse: "Browse the temples",
  },
  ml: {
    title: "വിവരങ്ങൾ അയയ്ക്കാനുള്ള സൗകര്യം ഉടൻ",
    body: "ഈ പതിപ്പിൽ വായിക്കാൻ മാത്രമേ കഴിയൂ, ഒന്നും സ്വീകരിക്കാൻ ഇപ്പോൾ കഴിയില്ല. നിങ്ങൾക്ക് അറിയാവുന്നത് അയയ്ക്കാനുള്ള ഫോമും എഡിറ്റർമാരുടെ ഡെസ്കും സൈറ്റിന്റെ ഡാറ്റാബേസ് പ്രവർത്തിച്ചു തുടങ്ങുമ്പോൾ തുറക്കും.",
    meanwhile: "അതുവരെ, സൈറ്റിലെ എല്ലാ രേഖകളും ഉത്സവങ്ങളും സ്രോതസ്സുകളും പതിവുപോലെ വായിക്കാം.",
    browse: "ക്ഷേത്രങ്ങൾ കാണുക",
  },
} as const;

export function readOnlyStrings(locale: Locale) {
  return STRINGS[locale] ?? STRINGS.en;
}
