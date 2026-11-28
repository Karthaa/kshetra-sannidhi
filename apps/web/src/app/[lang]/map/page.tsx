import type { Metadata } from "next";
import Link from "next/link";
import { MapView, type MapPoint } from "@/components/MapView";
import { PageIntro } from "@/components/Section";
import { getDictionary } from "@/i18n";
import { getSiteCards } from "@/lib/data";
import { localText, siteName } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.map.title, description: dict.map.lead, alternates: languageAlternates("/map") };
}

export default async function MapPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const cards = await getSiteCards();
  const located = cards.filter((c) => c.lat != null && c.lng != null);
  const points: MapPoint[] = located.map((c) => {
    const name = siteName(c, locale);
    return {
      slug: c.slug,
      name: name.text,
      nameLang: name.lang,
      place: [c.locality, localText(c.district_name_en, c.district_name_local, locale)].filter(Boolean).join(", "),
      lat: c.lat as number,
      lng: c.lng as number,
      href: `/${locale}/temples/${c.slug}`,
    };
  });

  return (
    <>
      <PageIntro eyebrow={dict.nav.temples} title={dict.map.title} lead={dict.map.lead} />
      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_20rem]">
        {points.length > 0 ? <MapView points={points} label={dict.map.title} attribution={dict.map.attribution} /> : <p className="text-ink-mute">{dict.map.none}</p>}
        <section aria-labelledby="map-list">
          <h2 id="map-list" className="text-[1.2rem]">{dict.map.list}</h2>
          <ul className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto pr-1 text-[0.95rem]">
            {points.map((p) => (
              <li key={p.slug}>
                <Link href={p.href} className="link-quiet font-medium" lang={p.nameLang}>{p.name}</Link>
                <span className="block text-[0.85rem] text-ink-mute">{p.place}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[0.85rem] text-ink-mute" lang="en">{located.length} / {cards.length}</p>
        </section>
      </div>
    </>
  );
}
