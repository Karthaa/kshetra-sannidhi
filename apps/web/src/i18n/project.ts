import type { Locale } from "./config";

/**
 * The project page: what was built, what the research found and how the site works.
 * Numbers are passed in from the data; nothing here states a count of its own.
 */
type N = string;

export interface ProjectStrings {
  nav: string;
  kicker: string;
  title: string;
  lead: string;
  glanceTitle: string;
  glance: { records: string; statements: string; sources: string; photos: string; festivals: string; districts: (total: N) => string; listed: string; reviewed: string };
  reviewedNote: string;
  problemTitle: string;
  problem: string[];
  findingsTitle: string;
  findingsLead: string;
  findings: (n: {
    records: N; districts: N; candidates: N; inResearch: N;
    listed: N; osmMatched: N; osmElements: N;
    mlNames: N; photos: N; approximate: N; positioned: N;
    sources: N; strongSources: N; mlSources: N;
  }) => { title: string; body: string }[];
  builtTitle: string;
  builtLead: string;
  built: { title: string; body: string }[];
  principlesTitle: string;
  principlesBody: string;
  readMethod: string;
  readSources: string;
  backendTitle: string;
  backend: (savedOn: string) => string[];
  backendLive: string[];
  creatorTitle: string;
  footerNote: (savedOn: string) => string;
}

const en: ProjectStrings = {
  nav: "The project",
  kicker: "Project case study",
  title: "Building Kshetra Sannidhi",
  lead: "A bilingual, source-backed reference to Kerala's temples and sacred heritage, built from the ground up as a research preview: the research, the evidence model, the website and the tools behind it.",
  glanceTitle: "At a glance",
  glance: {
    records: "Temple records documented",
    statements: "Statements, each tied to its sources",
    sources: "Sources catalogued",
    photos: "Records with an openly licensed photograph",
    festivals: "Festivals recorded",
    districts: (total) => `Districts covered, of ${total}`,
    listed: "More places listed from OpenStreetMap, not yet documented",
    reviewed: "Records checked by a human editor so far",
  },
  reviewedNote: "Every record was compiled with AI assistance from cited sources. None has been checked by a human editor yet, so none is marked Verified.",
  problemTitle: "Why this exists",
  problem: [
    "Kerala has thousands of temples, kavus and shrines, but what is written about them is scattered across temple websites, Devaswom board notices, tourism pages, books and word of mouth. Much of it repeats itself without saying where it came from, and the Malayalam and English versions often disagree.",
    "Kshetra Sannidhi treats each temple as a record built from evidence. Every statement shows the sources behind it, gaps are listed openly, and where sources disagree the page says so instead of picking one.",
  ],
  findingsTitle: "What the research found",
  findingsLead: "Numbers come from the site's own data; the comparisons come from the research notes kept with the project.",
  findings: (n) => [
    {
      title: "A careful start, not a complete list",
      body: `${n.records} temples are documented across ${n.districts} districts. Another ${n.candidates} candidates and ${n.inResearch} records in research are waiting for enough sources before they are shown.`,
    },
    {
      title: "Most temples are still undocumented anywhere reliable",
      body: `OpenStreetMap holds ${n.osmElements} entries for places of worship in Kerala. After removing unnamed, generic and duplicate entries, ${n.listed} named places remain that this site has not documented yet, and only ${n.osmMatched} entries matched a record here.`,
    },
    {
      title: "Malayalam is the biggest gap",
      body: `Only ${n.mlNames} of ${n.records} records have a Malayalam name taken from a source. Many English pages spell the same temple several ways, so names are recorded as found, with their source.`,
    },
    {
      title: "Photographs and positions are thin",
      body: `${n.photos} records have an openly licensed photograph, credited to its author. ${n.approximate} of the ${n.positioned} map positions are approximate, and the map says so.`,
    },
    {
      title: "Every source is rated, not just listed",
      body: `${n.sources} sources are catalogued, each with a reliability rating and the terms on which it may be used. ${n.strongSources} are rated high or medium. Only ${n.mlSources} are in Malayalam, which is where the next round of research has to go.`,
    },
    {
      title: "Calendars rarely show their working",
      body: "None of six popular Malayalam calendar apps reviewed states how its dates are calculated or for which place. Kerala Tourism labels its own festival dates approximate. This site's calendar engine was checked against the Indian government's Rashtriya Panchang for 2026 to 2027: all 400 tithi endings and 390 nakshatra endings fell within one minute.",
    },
  ],
  builtTitle: "How it is built",
  builtLead: "Designed and built end to end: research pipeline, database, website, editor tools and tests.",
  built: [
    { title: "An evidence model", body: "Each statement links to the sources that support it, with a quote or locator where the source allows. Labels: Verified, Source documented, Community submitted and Sources differ, plus a separate Tradition or belief marker. AI never marks anything Verified." },
    { title: "A secure database", body: "PostgreSQL on Supabase, with row-level security on every table, so the public sees only what is approved. The website holds only a publishable key, never a secret one." },
    { title: "An editor's desk", body: "Staff sign-in and a review queue for contributions and for outside resources such as videos and archives, which stay hidden until an editor approves them." },
    { title: "Contributions from readers", body: "A form for corrections, stories, sources and new places, with reference numbers and rate limits, starting from any temple page or map pin." },
    { title: "A Malayalam calendar", body: "Its own engine works out the Malayalam month, tithi and nakshatra for a place in Kerala. Every value is labelled as calculated, to be confirmed with the temple." },
    { title: "A map and a listed-places layer", body: "Leaflet with OpenStreetMap tiles, grouped markers and an optional layer of places OpenStreetMap lists but this site has not yet documented." },
    { title: "Bilingual and accessible", body: "Every page in English and Malayalam, readable from 320-pixel phones up, with about 470 automated browser tests including accessibility checks." },
    { title: "Modern, maintainable stack", body: "Next.js 16, React 19, TypeScript and Tailwind CSS, with the research import written as a repeatable merge so new findings never overwrite reviewed work." },
  ],
  principlesTitle: "Principles",
  principlesBody: "Never invent a record, a source, a date or a photograph. Show the source for every statement. Never present unreviewed material as fact. Never claim to cover every temple.",
  readMethod: "How records are made",
  readSources: "All sources",
  backendTitle: "About this copy of the site",
  backend: (savedOn) => [
    "The full backend is built and connected: a Supabase database with row-level security, the contribution form and the editor's desk.",
    `The database is paused for now because its free hosting slot is being used by another project. This copy runs from a saved snapshot of that database taken on ${savedOn}, so every record, source and festival can be read, but sending information and staff sign-in are closed until the database is switched back on.`,
  ],
  backendLive: [
    "The full backend is built and connected: a Supabase database with row-level security, the contribution form and the editor's desk.",
  ],
  creatorTitle: "Built by",
  footerNote: (savedOn) => `Read-only copy saved on ${savedOn}. The backend is built but paused.`,
};

const ml: ProjectStrings = {
  nav: "പദ്ധതിയെക്കുറിച്ച്",
  kicker: "പദ്ധതി പഠനം",
  title: "ക്ഷേത്ര സന്നിധി നിർമ്മിച്ച വിധം",
  lead: "കേരളത്തിലെ ക്ഷേത്രങ്ങളെയും പവിത്ര പൈതൃകത്തെയും കുറിച്ച് സ്രോതസ്സുകളുടെ പിൻബലമുള്ള ദ്വിഭാഷാ റഫറൻസ്. ഗവേഷണം, തെളിവുകളുടെ ഘടന, വെബ്സൈറ്റ്, അതിനു പിന്നിലെ ഉപകരണങ്ങൾ എന്നിവയെല്ലാം ആദ്യം മുതൽ നിർമ്മിച്ച ഒരു ഗവേഷണ പ്രിവ്യൂ.",
  glanceTitle: "ഒറ്റനോട്ടത്തിൽ",
  glance: {
    records: "രേഖപ്പെടുത്തിയ ക്ഷേത്രങ്ങൾ",
    statements: "പ്രസ്താവനകൾ, ഓരോന്നും സ്രോതസ്സുമായി ബന്ധിപ്പിച്ചത്",
    sources: "പട്ടികപ്പെടുത്തിയ സ്രോതസ്സുകൾ",
    photos: "തുറന്ന ലൈസൻസുള്ള ചിത്രമുള്ള രേഖകൾ",
    festivals: "രേഖപ്പെടുത്തിയ ഉത്സവങ്ങൾ",
    districts: (total) => `ഉൾപ്പെട്ട ജില്ലകൾ, ആകെ ${total}-ൽ`,
    listed: "OpenStreetMap-ൽ നിന്നുള്ള, ഇനിയും രേഖപ്പെടുത്താത്ത സ്ഥലങ്ങൾ",
    reviewed: "ഇതുവരെ ഒരു എഡിറ്റർ പരിശോധിച്ച രേഖകൾ",
  },
  reviewedNote: "ഓരോ രേഖയും ഉദ്ധരിച്ച സ്രോതസ്സുകളിൽ നിന്ന് AI സഹായത്തോടെ തയ്യാറാക്കിയതാണ്. ഇതുവരെ ഒന്നും ഒരു എഡിറ്റർ പരിശോധിച്ചിട്ടില്ല, അതിനാൽ ഒന്നിനും 'സ്ഥിരീകരിച്ചത്' എന്ന അടയാളമില്ല.",
  problemTitle: "എന്തിനാണ് ഇത്",
  problem: [
    "കേരളത്തിൽ ആയിരക്കണക്കിന് ക്ഷേത്രങ്ങളും കാവുകളും ആരാധനാലയങ്ങളുമുണ്ട്. എന്നാൽ അവയെക്കുറിച്ചുള്ള വിവരങ്ങൾ ക്ഷേത്ര വെബ്സൈറ്റുകളിലും ദേവസ്വം ബോർഡ് അറിയിപ്പുകളിലും ടൂറിസം പേജുകളിലും പുസ്തകങ്ങളിലും വാമൊഴിയിലുമായി ചിതറിക്കിടക്കുന്നു. പലതും എവിടെ നിന്നെന്ന് പറയാതെ ആവർത്തിക്കപ്പെടുന്നു, മലയാളം, ഇംഗ്ലീഷ് പതിപ്പുകൾ പലപ്പോഴും തമ്മിൽ യോജിക്കുന്നുമില്ല.",
    "ക്ഷേത്ര സന്നിധി ഓരോ ക്ഷേത്രത്തെയും തെളിവുകളിൽ നിന്ന് നിർമ്മിച്ച ഒരു രേഖയായി കാണുന്നു. ഓരോ പ്രസ്താവനയുടെയും പിന്നിലെ സ്രോതസ്സുകൾ കാണിക്കുന്നു, വിടവുകൾ തുറന്നു പറയുന്നു, സ്രോതസ്സുകൾ തമ്മിൽ വ്യത്യാസമുള്ളിടത്ത് ഒന്നിനെ തിരഞ്ഞെടുക്കാതെ അക്കാര്യം വ്യക്തമാക്കുന്നു.",
  ],
  findingsTitle: "ഗവേഷണത്തിൽ കണ്ടെത്തിയത്",
  findingsLead: "എണ്ണങ്ങൾ സൈറ്റിലെ ഡാറ്റയിൽ നിന്നുള്ളതാണ്; താരതമ്യങ്ങൾ പദ്ധതിയോടൊപ്പം സൂക്ഷിച്ചിട്ടുള്ള ഗവേഷണ കുറിപ്പുകളിൽ നിന്നും.",
  findings: (n) => [
    {
      title: "സൂക്ഷ്മമായ തുടക്കം, സമ്പൂർണ്ണ പട്ടികയല്ല",
      body: `${n.districts} ജില്ലകളിലായി ${n.records} ക്ഷേത്രങ്ങൾ രേഖപ്പെടുത്തിയിട്ടുണ്ട്. ആവശ്യത്തിന് സ്രോതസ്സുകൾ ലഭിക്കുന്നതുവരെ ${n.candidates} സാധ്യതാ സ്ഥലങ്ങളും ഗവേഷണത്തിലുള്ള ${n.inResearch} രേഖകളും പ്രസിദ്ധീകരിക്കാതെ കാത്തിരിക്കുന്നു.`,
    },
    {
      title: "മിക്ക ക്ഷേത്രങ്ങളും ഇപ്പോഴും വിശ്വസനീയമായി എവിടെയും രേഖപ്പെടുത്തിയിട്ടില്ല",
      body: `കേരളത്തിലെ ആരാധനാലയങ്ങൾക്കായി OpenStreetMap-ൽ ${n.osmElements} എൻട്രികളുണ്ട്. പേരില്ലാത്തവയും പൊതുവായ പേരുള്ളവയും ആവർത്തനങ്ങളും ഒഴിവാക്കിയപ്പോൾ ഈ സൈറ്റ് ഇനിയും രേഖപ്പെടുത്താത്ത ${n.listed} സ്ഥലങ്ങൾ ബാക്കിയുണ്ട്; ${n.osmMatched} എൻട്രികൾ മാത്രമാണ് ഇവിടത്തെ രേഖകളുമായി പൊരുത്തപ്പെട്ടത്.`,
    },
    {
      title: "ഏറ്റവും വലിയ വിടവ് മലയാളത്തിലാണ്",
      body: `${n.records} രേഖകളിൽ ${n.mlNames} എണ്ണത്തിന് മാത്രമാണ് സ്രോതസ്സിൽ നിന്നെടുത്ത മലയാളം പേരുള്ളത്. ഇംഗ്ലീഷ് പേജുകൾ ഒരേ ക്ഷേത്രത്തിന്റെ പേര് പല രീതിയിൽ എഴുതുന്നതിനാൽ, പേരുകൾ കണ്ടതുപോലെ, സ്രോതസ്സ് സഹിതം രേഖപ്പെടുത്തുന്നു.`,
    },
    {
      title: "ചിത്രങ്ങളും സ്ഥാനങ്ങളും കുറവാണ്",
      body: `${n.photos} രേഖകൾക്ക് രചയിതാവിന് കടപ്പാട് നൽകിയ, തുറന്ന ലൈസൻസുള്ള ചിത്രമുണ്ട്. ${n.positioned} മാപ്പ് സ്ഥാനങ്ങളിൽ ${n.approximate} എണ്ണം ഏകദേശമാണ്, മാപ്പ് അക്കാര്യം വ്യക്തമാക്കുന്നു.`,
    },
    {
      title: "ഓരോ സ്രോതസ്സും പട്ടികപ്പെടുത്തുക മാത്രമല്ല, വിലയിരുത്തുകയും ചെയ്യുന്നു",
      body: `${n.sources} സ്രോതസ്സുകൾ പട്ടികപ്പെടുത്തിയിട്ടുണ്ട്, ഓരോന്നിനും വിശ്വാസ്യതാ റേറ്റിംഗും ഉപയോഗ വ്യവസ്ഥകളും സഹിതം. ${n.strongSources} എണ്ണത്തിന് ഉയർന്നതോ ഇടത്തരമോ ആയ റേറ്റിംഗുണ്ട്. ${n.mlSources} എണ്ണം മാത്രമാണ് മലയാളത്തിലുള്ളത്; അടുത്ത ഗവേഷണ ഘട്ടം അവിടെയാണ് ശ്രദ്ധിക്കേണ്ടത്.`,
    },
    {
      title: "കലണ്ടറുകൾ കണക്കുകൂട്ടൽ രീതി അപൂർവമായേ കാണിക്കൂ",
      body: "പരിശോധിച്ച ആറ് ജനപ്രിയ മലയാളം കലണ്ടർ ആപ്പുകളിൽ ഒന്നും തീയതികൾ എങ്ങനെ, ഏത് സ്ഥലത്തിനായി കണക്കാക്കുന്നു എന്ന് പറയുന്നില്ല. കേരള ടൂറിസം സ്വന്തം ഉത്സവ തീയതികൾ ഏകദേശമെന്ന് അടയാളപ്പെടുത്തുന്നു. ഈ സൈറ്റിന്റെ കലണ്ടർ എഞ്ചിൻ 2026-27-ലെ കേന്ദ്ര സർക്കാരിന്റെ രാഷ്ട്രീയ പഞ്ചാംഗവുമായി ഒത്തുനോക്കി: 400 തിഥി അവസാനങ്ങളും 390 നക്ഷത്ര അവസാനങ്ങളും ഒരു മിനിറ്റിനുള്ളിൽ പൊരുത്തപ്പെട്ടു.",
    },
  ],
  builtTitle: "എങ്ങനെ നിർമ്മിച്ചു",
  builtLead: "ഗവേഷണ പ്രക്രിയ, ഡാറ്റാബേസ്, വെബ്സൈറ്റ്, എഡിറ്റർ ഉപകരണങ്ങൾ, പരിശോധനകൾ എന്നിവയെല്ലാം രൂപകൽപ്പന ചെയ്ത് നിർമ്മിച്ചത്.",
  built: [
    { title: "തെളിവുകളുടെ ഘടന", body: "ഓരോ പ്രസ്താവനയും അതിനെ പിന്തുണയ്ക്കുന്ന സ്രോതസ്സുകളുമായി ബന്ധിപ്പിച്ചിരിക്കുന്നു. അടയാളങ്ങൾ: സ്ഥിരീകരിച്ചത്, സ്രോതസ്സ് രേഖപ്പെടുത്തിയത്, സമൂഹം നൽകിയത്, സ്രോതസ്സുകൾ വ്യത്യസ്തം; കൂടാതെ 'പാരമ്പര്യം അല്ലെങ്കിൽ വിശ്വാസം' എന്ന പ്രത്യേക അടയാളവും. AI ഒരിക്കലും ഒന്നിനെയും 'സ്ഥിരീകരിച്ചത്' എന്ന് അടയാളപ്പെടുത്തുന്നില്ല." },
    { title: "സുരക്ഷിതമായ ഡാറ്റാബേസ്", body: "Supabase-ലെ PostgreSQL, ഓരോ പട്ടികയിലും row-level security. അംഗീകരിച്ചവ മാത്രമേ പൊതുജനങ്ങൾ കാണൂ. വെബ്സൈറ്റിൽ പൊതു കീ മാത്രം, രഹസ്യ കീ ഒരിക്കലുമില്ല." },
    { title: "എഡിറ്റർമാരുടെ ഡെസ്ക്", body: "ജീവനക്കാർക്കുള്ള സൈൻ-ഇനും, സംഭാവനകളും വീഡിയോകളും ആർക്കൈവുകളും പോലുള്ള പുറം സ്രോതസ്സുകളും പരിശോധിക്കാനുള്ള ക്യൂവും. എഡിറ്റർ അംഗീകരിക്കുന്നതുവരെ അവ മറഞ്ഞിരിക്കും." },
    { title: "വായനക്കാരുടെ സംഭാവനകൾ", body: "തിരുത്തലുകൾ, കഥകൾ, സ്രോതസ്സുകൾ, പുതിയ സ്ഥലങ്ങൾ എന്നിവ അയയ്ക്കാനുള്ള ഫോം; റഫറൻസ് നമ്പറും പരിധികളും സഹിതം, ഏത് ക്ഷേത്ര പേജിൽ നിന്നും മാപ്പിൽ നിന്നും തുടങ്ങാം." },
    { title: "മലയാളം കലണ്ടർ", body: "കേരളത്തിലെ ഒരു സ്ഥലത്തിനായി മലയാള മാസം, തിഥി, നക്ഷത്രം എന്നിവ സ്വന്തം എഞ്ചിൻ കണക്കാക്കുന്നു. ഓരോ മൂല്യവും 'കണക്കാക്കിയത്, ക്ഷേത്രത്തിൽ ഉറപ്പാക്കുക' എന്ന് അടയാളപ്പെടുത്തിയിരിക്കുന്നു." },
    { title: "മാപ്പും പട്ടികയിലെ സ്ഥലങ്ങളും", body: "OpenStreetMap ടൈലുകളുള്ള Leaflet മാപ്പ്, കൂട്ടമായി കാണിക്കുന്ന അടയാളങ്ങൾ, OpenStreetMap-ൽ ഉള്ളതും ഇവിടെ ഇനിയും രേഖപ്പെടുത്താത്തതുമായ സ്ഥലങ്ങളുടെ ഐച്ഛിക പാളി." },
    { title: "ദ്വിഭാഷയും എല്ലാവർക്കും ഉപയോഗിക്കാവുന്നതും", body: "എല്ലാ പേജുകളും ഇംഗ്ലീഷിലും മലയാളത്തിലും, 320 പിക്സൽ ഫോണുകൾ മുതൽ വായിക്കാം. ആക്സസിബിലിറ്റി പരിശോധനകൾ ഉൾപ്പെടെ ഏകദേശം 470 ഓട്ടോമേറ്റഡ് ബ്രൗസർ ടെസ്റ്റുകൾ." },
    { title: "ആധുനികവും പരിപാലിക്കാവുന്നതുമായ സാങ്കേതികവിദ്യ", body: "Next.js 16, React 19, TypeScript, Tailwind CSS. പുതിയ കണ്ടെത്തലുകൾ പരിശോധിച്ച ജോലിയെ മായ്ക്കാതിരിക്കാൻ ഗവേഷണ ഇറക്കുമതി ആവർത്തിക്കാവുന്ന ലയനമായി എഴുതിയിരിക്കുന്നു." },
  ],
  principlesTitle: "തത്വങ്ങൾ",
  principlesBody: "ഒരു രേഖയോ സ്രോതസ്സോ തീയതിയോ ചിത്രമോ ഒരിക്കലും കെട്ടിച്ചമയ്ക്കില്ല. ഓരോ പ്രസ്താവനയുടെയും സ്രോതസ്സ് കാണിക്കും. പരിശോധിക്കാത്തവയെ വസ്തുതയായി അവതരിപ്പിക്കില്ല. എല്ലാ ക്ഷേത്രങ്ങളും ഉൾക്കൊള്ളുന്നുവെന്ന് അവകാശപ്പെടില്ല.",
  readMethod: "രേഖകൾ തയ്യാറാക്കുന്ന വിധം",
  readSources: "എല്ലാ സ്രോതസ്സുകളും",
  backendTitle: "സൈറ്റിന്റെ ഈ പതിപ്പിനെക്കുറിച്ച്",
  backend: (savedOn) => [
    "പൂർണ്ണമായ ബാക്കെൻഡ് നിർമ്മിച്ച് ബന്ധിപ്പിച്ചിട്ടുണ്ട്: row-level security ഉള്ള Supabase ഡാറ്റാബേസ്, സംഭാവന ഫോം, എഡിറ്റർമാരുടെ ഡെസ്ക്.",
    `ഡാറ്റാബേസിന്റെ സൗജന്യ ഹോസ്റ്റിംഗ് സ്ലോട്ട് മറ്റൊരു പദ്ധതി ഉപയോഗിക്കുന്നതിനാൽ അത് ഇപ്പോൾ താൽക്കാലികമായി നിർത്തിയിരിക്കുന്നു. ${savedOn}-ന് എടുത്ത ആ ഡാറ്റാബേസിന്റെ പകർപ്പിൽ നിന്നാണ് ഈ പതിപ്പ് പ്രവർത്തിക്കുന്നത്. എല്ലാ രേഖകളും സ്രോതസ്സുകളും ഉത്സവങ്ങളും വായിക്കാം, എന്നാൽ ഡാറ്റാബേസ് വീണ്ടും പ്രവർത്തിക്കുന്നതുവരെ വിവരങ്ങൾ അയയ്ക്കലും ജീവനക്കാരുടെ സൈൻ-ഇനും ലഭ്യമല്ല.`,
  ],
  backendLive: [
    "പൂർണ്ണമായ ബാക്കെൻഡ് നിർമ്മിച്ച് ബന്ധിപ്പിച്ചിട്ടുണ്ട്: row-level security ഉള്ള Supabase ഡാറ്റാബേസ്, സംഭാവന ഫോം, എഡിറ്റർമാരുടെ ഡെസ്ക്.",
  ],
  creatorTitle: "നിർമ്മിച്ചത്",
  footerNote: (savedOn) => `${savedOn}-ന് സൂക്ഷിച്ച, വായിക്കാൻ മാത്രമുള്ള പതിപ്പ്. ബാക്കെൻഡ് നിർമ്മിച്ചതാണ്, ഇപ്പോൾ നിർത്തിവച്ചിരിക്കുന്നു.`,
};

export function projectStrings(locale: Locale): ProjectStrings {
  return locale === "ml" ? ml : en;
}
