/** Great-circle distance in kilometres between two positions. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distances are between approximate positions, so they are shown rounded and never to a decimal. */
export function roundKm(km: number): string {
  if (km < 1) return "1";
  if (km < 20) return String(Math.round(km));
  return String(Math.round(km / 5) * 5);
}

/** Directions by name. Google Maps resolves the place itself, so an approximate recorded position is never passed off as exact. */
export function directionsLink(parts: (string | null | undefined)[]): string {
  const destination = [...parts.filter(Boolean), "Kerala"].join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
