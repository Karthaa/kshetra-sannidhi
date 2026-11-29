import type { Metadata } from "next";
import { MapExplorer } from "@/components/MapExplorer";
import type { MapPoint } from "@/components/MapView";
import { EmptyState, PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { getSiteCards } from "@/lib/data";
import { localText, siteName } from "@/lib/format";
import { directionsLink } from "@/lib/geo";
import { listedStrings } from "@/i18n/listed";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return pageMeta(locale, "/map", { title: dict.map.title, description: dict.map.lead });
}

export default async function MapPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const u = dict.ui.map;
  const l = listedStrings(locale);
  const cards = await getSiteCards();
  const located = cards.filter((c) => c.lat != null && c.lng != null);
  const points: MapPoint[] = located.map((c) => {
    const name = siteName(c, locale);
    return {
      slug: c.slug,
      name: name.text,
      nameLang: name.lang,
      place: [localText(c.locality, c.locality_local, locale), localText(c.district_name_en, c.district_name_local, locale)].filter(Boolean).join(", "),
      lat: c.lat as number,
      lng: c.lng as number,
      href: `/${locale}/temples/${c.slug}`,
      directions: directionsLink([c.name_en, c.locality, c.district_name_en]),
    };
  });

  return (
    <>
      <PageIntro
        title={dict.map.title}
        lead={dict.map.lead}
        crumbs={[{ href: `/${locale}`, label: dict.site.breadcrumbHome }, { href: `/${locale}/explore`, label: dict.ui.nav.explore }]}
        crumbsLabel={dict.ui.common.breadcrumb}
      />
      <div className="container-page py-8 md:py-10">
        {points.length > 0 ? (
          <MapExplorer
            points={points}
            t={{
              title: dict.map.title, list: dict.map.list, attribution: dict.map.attribution,
              viewLabel: u.viewLabel, viewMap: u.viewMap, viewList: u.viewList,
              nearMe: u.nearMe, nearExplain: u.nearExplain, nearAllow: u.nearAllow, nearCancel: u.nearCancel,
              nearDenied: u.nearDenied, nearUnsupported: u.nearUnsupported, nearSorted: u.nearSorted, nearReset: u.nearReset, group: u.group,
              listed: {
                toggle: l.mapToggle, note: l.mapToggleNote, loading: l.mapLoading, failed: l.mapFailed, chip: l.mapPopupChip,
                add: l.add, addHref: `/${locale}/contribute?listed={id}`, osm: l.osm, group: u.groupListed,
              },
              away: u.away("{km}"), directions: u.directions, external: dict.common.external,
            }}
          />
        ) : (
          <EmptyState title={dict.map.none} />
        )}
        <p className="tabular mt-6 text-[0.9rem] text-ink-mute">{u.positions(located.length, cards.length)} {u.accuracy}</p>
      </div>
    </>
  );
}
