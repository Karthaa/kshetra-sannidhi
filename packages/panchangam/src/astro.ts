// Sun and Moon positions from astronomy-engine, and the sidereal (nirayana) conversion.
import * as Astronomy from 'astronomy-engine';
import type { Convention } from './convention.ts';

const J2000 = 2451545.0;
const DAY_MS = 86_400_000;
const UNIX_EPOCH_JD = 2440587.5;

/** Julian Day (UT) of a millisecond timestamp. */
export const jdUt = (ms: number): number => ms / DAY_MS + UNIX_EPOCH_JD;

const norm = (deg: number): number => ((deg % 360) + 360) % 360;

/** IAU 2006 general precession in longitude, arcseconds, T in Julian centuries from J2000 (TT). */
const precession = (T: number): number => 5028.796195 * T + 1.1054348 * T * T;

/** Apparent (true equinox of date) geocentric ecliptic longitude of the Sun, degrees. */
export function sunLongitude(ms: number): number {
  return norm(Astronomy.SunPosition(new Date(ms)).elon);
}

/** Apparent (true equinox of date) geocentric ecliptic longitude of the Moon, degrees. */
export function moonLongitude(ms: number): number {
  return norm(Astronomy.EclipticGeoMoon(new Date(ms)).lon);
}

/** True Lahiri ayanamsa (mean value plus nutation in longitude), degrees. */
export function ayanamsa(ms: number, conv: Convention): number {
  const t = Astronomy.MakeTime(new Date(ms));
  const jdTt = t.tt + J2000;
  const T = (jdTt - J2000) / 36525;
  const T0 = (conv.ayanamsaEpochJd - J2000) / 36525;
  const mean = conv.ayanamsaAtEpoch + (precession(T) - precession(T0)) / 3600;
  return mean + Astronomy.e_tilt(t).dpsi / 3600;
}

export const siderealSun = (ms: number, conv: Convention): number => norm(sunLongitude(ms) - ayanamsa(ms, conv));
export const siderealMoon = (ms: number, conv: Convention): number => norm(moonLongitude(ms) - ayanamsa(ms, conv));
/** Moon minus Sun, degrees (ayanamsa cancels). */
export const elongation = (ms: number): number => norm(moonLongitude(ms) - sunLongitude(ms));

export { norm };
