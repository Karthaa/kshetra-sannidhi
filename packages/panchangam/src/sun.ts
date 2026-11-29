// Sunrise and sunset at a reference location, by the convention's altitude of the Sun's centre.
import * as Astronomy from 'astronomy-engine';
import type { Convention, ReferenceLocation } from './convention.ts';
import { istMidnight } from './time.ts';

function search(date: string, loc: ReferenceLocation, conv: Convention, direction: 1 | -1): number {
  const observer = new Astronomy.Observer(loc.latitude, loc.longitude, loc.elevationM);
  const t = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, direction, new Date(istMidnight(date)), 1, conv.sunriseAltitude);
  if (!t) throw new Error(`No ${direction > 0 ? 'sunrise' : 'sunset'} found for ${date} at ${loc.code}`);
  return t.date.getTime();
}

export const sunrise = (date: string, loc: ReferenceLocation, conv: Convention): number => search(date, loc, conv, 1);
export const sunset = (date: string, loc: ReferenceLocation, conv: Convention): number => search(date, loc, conv, -1);
