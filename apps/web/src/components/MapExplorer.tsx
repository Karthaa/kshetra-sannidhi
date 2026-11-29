"use client";

import { List, LocateFixed, Map as MapIcon, Navigation } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { distanceKm, roundKm } from "@/lib/geo";
import { MapView, type ListedPoint, type MapPoint } from "./MapView";

export interface MapStrings {
  title: string;
  list: string;
  attribution: string;
  viewLabel: string;
  viewMap: string;
  viewList: string;
  nearMe: string;
  nearExplain: string;
  nearAllow: string;
  nearCancel: string;
  nearDenied: string;
  nearUnsupported: string;
  nearSorted: string;
  nearReset: string;
  group: string;
  listed: { toggle: string; note: string; loading: string; failed: string; chip: string; add: string; addHref: string; osm: string; group: string };
  away: string;
  directions: string;
  external: string;
}

type Near = { state: "idle" } | { state: "asking" } | { state: "locating" } | { state: "sorted"; lat: number; lng: number } | { state: "failed"; message: string };

/**
 * The map with its list. The reader can switch between them on a small screen,
 * and can sort the list by distance. Position is requested only after they have
 * read what it is used for and pressed the button; nothing here needs it.
 */
export function MapExplorer({ points, t }: { points: MapPoint[]; t: MapStrings }) {
  const [view, setView] = useState<"map" | "list">("map");
  const [near, setNear] = useState<Near>({ state: "idle" });
  // Places listed in OpenStreetMap are many; they are fetched only when the reader asks for them.
  const [listed, setListed] = useState<{ state: "off" | "loading" | "failed" } | { state: "on"; points: ListedPoint[] }>({ state: "off" });

  async function toggleListed(on: boolean) {
    if (!on) return setListed({ state: "off" });
    setListed({ state: "loading" });
    try {
      const res = await fetch("/data/osm-listed-points.json");
      if (!res.ok) throw new Error(String(res.status));
      setListed({ state: "on", points: (await res.json()) as ListedPoint[] });
    } catch {
      setListed({ state: "failed" });
    }
  }

  const origin = near.state === "sorted" ? near : null;
  const rows = useMemo(() => {
    if (!origin) return points.map((p) => ({ point: p, km: null as number | null }));
    return points.map((p) => ({ point: p, km: distanceKm(origin, p) })).sort((a, b) => a.km - b.km);
  }, [points, origin]);

  function locate() {
    if (!("geolocation" in navigator)) {
      setNear({ state: "failed", message: t.nearUnsupported });
      return;
    }
    setNear({ state: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNear({ state: "sorted", lat: pos.coords.latitude, lng: pos.coords.longitude });
        setView("list");
      },
      () => setNear({ state: "failed", message: t.nearDenied }),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
    );
  }

  const tab = (on: boolean) => `inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[0.4rem] px-4 text-[0.95rem] font-semibold transition-colors duration-[var(--duration-fast)] ${on ? "bg-surface text-brand shadow-card" : "text-ink-mute hover:text-ink"}`;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label={t.viewLabel} className="flex w-full rounded-[var(--radius-control)] bg-sunken p-1 sm:w-auto lg:hidden">
          <button type="button" aria-pressed={view === "map"} className={tab(view === "map")} onClick={() => setView("map")}><MapIcon size={17} aria-hidden="true" />{t.viewMap}</button>
          <button type="button" aria-pressed={view === "list"} className={tab(view === "list")} onClick={() => setView("list")}><List size={17} aria-hidden="true" />{t.viewList}</button>
        </div>
        {near.state === "sorted" ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNear({ state: "idle" })}>{t.nearReset}</button>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" aria-expanded={near.state === "asking"} disabled={near.state === "locating"} onClick={() => setNear(near.state === "asking" ? { state: "idle" } : { state: "asking" })}>
            <LocateFixed size={17} aria-hidden="true" />
            {t.nearMe}
          </button>
        )}
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.95rem] font-semibold">
          <input type="checkbox" className="size-5 accent-[var(--color-accent)]" checked={listed.state === "on" || listed.state === "loading"} onChange={(e) => toggleListed(e.target.checked)} aria-describedby="map-listed-note" />
          {t.listed.toggle}
        </label>
        <span id="map-listed-note" className="text-[0.86rem] text-ink-mute">{listed.state === "loading" ? t.listed.loading : listed.state === "failed" ? t.listed.failed : t.listed.note}</span>
        <p role="status" className="text-[0.9rem] text-ink-mute">
          {near.state === "sorted" ? t.nearSorted : near.state === "failed" ? near.message : ""}
        </p>
      </div>

      {near.state === "asking" && (
        <div className="pop-in mt-3 max-w-2xl rounded-[var(--radius-card)] bg-accent-soft px-4 py-3.5">
          <p className="text-[0.96rem]">{t.nearExplain}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={locate}>{t.nearAllow}</button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setNear({ state: "idle" })}>{t.nearCancel}</button>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className={view === "map" ? "" : "hidden lg:block"}>
          <MapView points={points} label={t.title} attribution={t.attribution} origin={origin} groupLabel={t.group} listed={listed.state === "on" ? listed.points : null} listedText={t.listed} />
        </div>
        <section aria-labelledby="map-list" className={view === "list" ? "" : "hidden lg:block"}>
          <h2 id="map-list" className="h-sub">{t.list}</h2>
          <ul className="mt-3 max-h-[36rem] overflow-y-auto overscroll-contain border-y border-line pr-1">
            {rows.map(({ point: p, km }) => (
              <li key={p.slug} className="flex items-start gap-3 border-t border-line py-3 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <Link href={p.href} className="link-quiet font-semibold" lang={p.nameLang}>{p.name}</Link>
                  <span className="block text-[0.88rem] text-ink-mute">{p.place}</span>
                  {km != null && <span className="tabular block text-[0.86rem] font-semibold text-accent">{t.away.replace("{km}", roundKm(km))}</span>}
                </div>
                <a href={p.directions} target="_blank" rel="noopener noreferrer" className="icon-btn shrink-0 text-brand" aria-label={`${t.directions}: ${p.name} (${t.external})`} title={t.directions}>
                  <Navigation size={18} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
