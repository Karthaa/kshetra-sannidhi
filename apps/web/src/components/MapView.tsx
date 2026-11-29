"use client";

import "leaflet/dist/leaflet.css";
import "./map.css";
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

/** Places closer together than this, in screen pixels, are drawn as one numbered circle. */
const CLUSTER_PX = 46;
/** At or beyond this zoom nothing is grouped: every place is drawn on its own. */
const SPREAD_ZOOM = 14;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function popup(p: MapPoint): string {
  return `<a href="${escapeHtml(p.href)}" lang="${escapeHtml(p.nameLang)}" class="map-popup-name">${escapeHtml(p.name)}</a><span class="map-popup-place">${escapeHtml(p.place)}</span>`;
}

/**
 * Group points that would overlap on screen at the current zoom: each point joins the first group
 * whose centre is within CLUSTER_PX of it, else starts a new one. Group centres end up at least
 * CLUSTER_PX apart, so the numbered circles (at most 44px wide) do not cover each other.
 * Simple and fast enough for a few thousand places, with no extra library.
 */
function groups(points: MapPoint[], project: (p: MapPoint) => { x: number; y: number }): MapPoint[][] {
  const found: { x: number; y: number; members: MapPoint[] }[] = [];
  for (const p of points) {
    const { x, y } = project(p);
    const near = found.find((g) => Math.hypot(g.x - x, g.y - y) < CLUSTER_PX);
    if (!near) {
      found.push({ x, y, members: [p] });
      continue;
    }
    near.members.push(p);
    const n = near.members.length;
    near.x += (x - near.x) / n;
    near.y += (y - near.y) / n;
  }
  return found.map((g) => g.members);
}

/** A secondary way to browse. The list beside it carries the same records for people who cannot use a map. */
export function MapView({ points, label, attribution, origin, groupLabel }: { points: MapPoint[]; label: string; attribution: string; origin?: { lat: number; lng: number } | null; groupLabel: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      const map = L.map(el.current, { scrollWheelZoom: false, zoomSnap: 0.25, attributionControl: true, minZoom: 6, maxBounds: [[6.5, 72.5], [14, 80]], maxBoundsViscosity: 0.8 });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution, className: "map-tiles" }).addTo(map);
      const layer = L.layerGroup().addTo(map);

      const draw = () => {
        layer.clearLayers();
        const zoom = map.getZoom();
        const sets = zoom >= SPREAD_ZOOM ? points.map((p) => [p]) : groups(points, (p) => map.project([p.lat, p.lng], zoom));
        for (const set of sets) {
          if (set.length === 1) {
            const p = set[0];
            L.circleMarker([p.lat, p.lng], { radius: 6, color: "#fbf8f1", weight: 2, fillColor: "#2c5641", fillOpacity: 1, className: "map-dot" })
              .bindPopup(popup(p))
              .addTo(layer);
            continue;
          }
          const bounds = L.latLngBounds(set.map((p) => [p.lat, p.lng] as [number, number]));
          const size = set.length < 10 ? 32 : set.length < 50 ? 38 : 44;
          const text = groupLabel.replace("{n}", String(set.length));
          const centre: [number, number] = [set.reduce((a, p) => a + p.lat, 0) / set.length, set.reduce((a, p) => a + p.lng, 0) / set.length];
          L.marker(centre, {
            icon: L.divIcon({ className: "map-group", html: `<span aria-hidden="true">${set.length}</span><span class="sr-only">${escapeHtml(text)}</span>`, iconSize: [size, size] }),
            title: text,
            keyboard: true,
          })
            .on("click", () => map.fitBounds(bounds.pad(0.35), { maxZoom: SPREAD_ZOOM }))
            .addTo(layer);
        }
      };

      if (origin) L.circleMarker([origin.lat, origin.lng], { radius: 7, color: "#7a5c14", weight: 3, fillColor: "#f1e7cc", fillOpacity: 1 }).addTo(map);
      if (points.length) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])).pad(0.08));
      else map.setView([10.3, 76.4], 7);
      draw();
      map.on("zoomend", draw);
      dispose = () => map.remove();
    })();
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [points, attribution, origin, groupLabel]);

  // `isolate` keeps Leaflet's own stacking (its panes sit at z-index 400 to 1000) inside the map,
  // so the map no longer draws over the sticky header and its menus while the page scrolls.
  return <div ref={el} role="application" aria-label={label} className="map-frame isolate h-[min(72vh,34rem)] min-h-[22rem] w-full overflow-hidden rounded-[var(--radius-panel)] border border-line bg-sunken md:h-[38rem]" />;
}
