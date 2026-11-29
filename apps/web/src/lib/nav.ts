import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";

export interface NavLink {
  href: string;
  label: string;
  hint?: string;
  /** A shorter label for the crowded bar across the top; the menu and footer keep the full one. */
  short?: string;
}
export interface NavGroup extends NavLink {
  children?: NavLink[];
  /** A link to the group's own page, shown at the foot of its menu. */
  hub?: NavLink;
}

/** The primary navigation. One definition feeds the header, the drawer and the footer. */
export function navModel(locale: Locale, dict: Dictionary): NavGroup[] {
  const t = dict.ui.nav;
  const p = `/${locale}`;
  return [
    {
      href: `${p}/explore`,
      label: t.explore,
      hub: { href: `${p}/explore`, label: t.exploreHub },
      children: [
        { href: `${p}/districts`, label: t.districts, hint: t.hintDistricts },
        { href: `${p}/deities`, label: t.deities, hint: t.hintDeities },
        { href: `${p}/traditions`, label: t.traditions, hint: t.hintTraditions },
        { href: `${p}/map`, label: t.map, hint: t.hintMap },
      ],
    },
    { href: `${p}/temples`, label: t.temples },
    { href: `${p}/festivals`, label: t.festivals },
    { href: `${p}/calendar`, label: t.calendar, short: t.calendarShort },
    { href: `${p}/heritage`, label: t.heritage },
    { href: `${p}/stories`, label: t.stories },
    {
      href: `${p}/about`,
      label: t.about,
      children: [
        { href: `${p}/about`, label: t.project, hint: t.hintProject },
        { href: `${p}/about/methodology`, label: t.methodology, hint: t.hintMethodology },
        { href: `${p}/sources`, label: t.sources, hint: t.hintSources },
        { href: `${p}/about/policies`, label: t.policies, hint: t.hintPolicies },
        { href: `${p}/about/contact`, label: t.contact, hint: t.hintContact },
      ],
    },
  ];
}

/** Text for the search box. Plain strings only, so it can cross to the browser. */
export interface SearchStrings {
  title: string;
  label: string;
  placeholder: string;
  submit: string;
  close: string;
  hint: string;
  groups: { site: string; district: string; deity: string; festival: string };
  seeAll: string;
  none: string;
  unavailable: string;
  countNone: string;
  countOne: string;
  countMany: string;
  placesOne: string;
  placesMany: string;
}

export function searchStrings(dict: Dictionary): SearchStrings {
  const s = dict.ui.search;
  return {
    title: s.title,
    label: s.label,
    placeholder: s.placeholder,
    submit: s.submit,
    close: s.close,
    hint: s.hint,
    groups: { site: s.places, district: s.districts, deity: s.deities, festival: s.festivals },
    seeAll: s.seeAll("{q}"),
    none: s.none,
    unavailable: s.unavailable,
    countNone: s.count(0),
    countOne: s.count(1),
    countMany: s.count(2).replace("2", "{n}"),
    placesOne: s.placesIn(1),
    placesMany: s.placesIn(2).replace("2", "{n}"),
  };
}
