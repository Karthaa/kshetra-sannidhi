// The calculation convention. Every stored or displayed result records which one produced it.
// A convention is immutable: any change to a constant or rule makes a new version.

export type MonthStartRule = 'three-fifths-daytime' | 'sunset';
export type EkadashiRule = 'sunrise' | 'arunodaya' | 'six-nazhika';

export interface Convention {
  code: string;
  label: string;
  library: { name: string; version: string };
  /** Lahiri (Chitrapaksha) ayanamsa, degrees, at the epoch, before nutation. */
  ayanamsaAtEpoch: number;
  /** Julian Day (TT) of that epoch. */
  ayanamsaEpochJd: number;
  /** Geometric altitude of the Sun's centre at sunrise and sunset, degrees (refraction + semi-diameter). */
  sunriseAltitude: number;
  monthStartRule: MonthStartRule;
  ekadashiRule: EkadashiRule;
  /** Minutes before sunrise that count as arunodaya for the Ekadashi rule. */
  arunodayaMinutes: number;
  timeZone: 'Asia/Kolkata';
  utcOffsetMinutes: 330;
}

export const KS_DRIK_LAHIRI_V1: Convention = Object.freeze({
  code: 'KS-Drik-Lahiri-v1',
  label: 'Drik (modern ephemeris), Lahiri ayanamsa calibrated to the Rashtriya Panchang, Kerala month rule A',
  library: { name: 'astronomy-engine', version: '2.1.19' },
  // Lahiri value at 1956-03-21 as used by the Swiss Ephemeris (SE_SIDM_LAHIRI, without nutation).
  // Checked on 2026-11-29 with scripts/calibrate.ts against the Rashtriya Panchang 2026-27: mean
  // difference +0.14 min for 15 sankranti times and -0.10 min for 390 nakshatra endings, when the
  // Panchang's printed minutes are read as rounded to the nearest minute.
  ayanamsaAtEpoch: 23.245524743,
  ayanamsaEpochJd: 2435553.5, // 1956-03-21 0h, the Rashtriya Panchang's reference date
  // Rashtriya Panchang: upper limb, horizontal refraction 31', semi-diameter 16'.
  sunriseAltitude: -(31 + 16) / 60,
  monthStartRule: 'three-fifths-daytime',
  ekadashiRule: 'arunodaya',
  arunodayaMinutes: 96,
  timeZone: 'Asia/Kolkata',
  utcOffsetMinutes: 330,
}) as Convention;

export interface ReferenceLocation {
  code: string;
  nameEn: string;
  nameMl: string;
  latitude: number;
  longitude: number;
  elevationM: number;
}

export const LOCATIONS: Record<string, ReferenceLocation> = {
  thrissur: { code: 'thrissur', nameEn: 'Thrissur', nameMl: 'തൃശ്ശൂർ', latitude: 10.5276, longitude: 76.2144, elevationM: 0 },
  thiruvananthapuram: { code: 'thiruvananthapuram', nameEn: 'Thiruvananthapuram', nameMl: 'തിരുവനന്തപുരം', latitude: 8.5241, longitude: 76.9366, elevationM: 0 },
  kasaragod: { code: 'kasaragod', nameEn: 'Kasaragod', nameMl: 'കാസർകോട്', latitude: 12.4996, longitude: 74.9869, elevationM: 0 },
};

export const DEFAULT_LOCATION = LOCATIONS.thrissur;
