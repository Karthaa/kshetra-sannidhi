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
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

/** A secondary way to browse. The list beside it carries the same records for people who cannot use a map. */
export function MapView({ points, label, attribution }: { points: MapPoint[]; label: string; attribution: string }) {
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
        L.circleMarker([p.lat, p.lng], { radius: 8, color: "#5a1f12", weight: 2, fillColor: "#7b2d1c", fillOpacity: 0.85 })
          .bindPopup(`<a href="${escapeHtml(p.href)}" lang="${escapeHtml(p.nameLang)}"><strong>${escapeHtml(p.name)}</strong></a><br>${escapeHtml(p.place)}`)
          .addTo(map),
      );
      if (markers.length) map.fitBounds(L.featureGroup(markers).getBounds().pad(0.15));
      else map.setView([10.3, 76.4], 7);
      dispose = () => map.remove();
    })();
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [points, attribution]);

  return <div ref={el} role="application" aria-label={label} className="h-[26rem] w-full overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper-deep md:h-[34rem]" />;
}
