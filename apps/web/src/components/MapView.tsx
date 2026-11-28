"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export interface MapPoint {
  slug: string;
  name: string;
  nameLang: string;
  place: string;
  lat: number;
  lng: number;
  href: string;
  directions: string;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

/** A secondary way to browse. The list beside it carries the same records for people who cannot use a map. */
export function MapView({ points, label, attribution, origin }: { points: MapPoint[]; label: string; attribution: string; origin?: { lat: number; lng: number } | null }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      const map = L.map(el.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution }).addTo(map);
      const markers = points.map((p) =>
        L.circleMarker([p.lat, p.lng], { radius: 8, color: "#142a20", weight: 2, fillColor: "#2c5641", fillOpacity: 0.9 })
          .bindPopup(`<a href="${escapeHtml(p.href)}" lang="${escapeHtml(p.nameLang)}"><strong>${escapeHtml(p.name)}</strong></a><br>${escapeHtml(p.place)}`)
          .addTo(map),
      );
      if (origin) L.circleMarker([origin.lat, origin.lng], { radius: 7, color: "#7a5c14", weight: 3, fillColor: "#f1e7cc", fillOpacity: 1 }).addTo(map);
      if (markers.length) map.fitBounds(L.featureGroup(markers).getBounds().pad(0.15));
      else map.setView([10.3, 76.4], 7);
      dispose = () => map.remove();
    })();
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [points, attribution, origin]);

  return <div ref={el} role="application" aria-label={label} className="h-[26rem] w-full overflow-hidden rounded-[var(--radius-panel)] border border-line bg-sunken md:h-[36rem]" />;
}
