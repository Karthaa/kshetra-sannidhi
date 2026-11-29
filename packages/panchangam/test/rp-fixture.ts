// Reads the Rashtriya Panchang comparison fixture (see the header of the .txt file).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface RpEnding { date: string; kind: 'tithi' | 'nakshatra' | 'yoga'; number: number; endMs: number }
export interface RpSankranti { ms: number; rasi: number }
export interface RpMonthStart { date: string; rasi: number }

const IST = 330 * 60_000;
const path = fileURLToPath(new URL('./fixtures/rashtriya-panchang-2026-27.txt', import.meta.url));

/** Milliseconds of a civil IST date at 00:00 plus minutes. */
export const istMs = (date: string, minutes = 0): number => Date.parse(`${date}T00:00:00Z`) - IST + minutes * 60_000;

export function readFixture() {
  const endings: RpEnding[] = [];
  const sankranti: RpSankranti[] = [];
  const monthStarts: RpMonthStart[] = [];
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const f = line.split('|');
    if (f[0] === 'S') {
      const [d, hm] = f[1].split(' ');
      const [h, m] = hm.split(':').map(Number);
      sankranti.push({ ms: istMs(d, h * 60 + m), rasi: Number(f[2]) });
    } else if (f[0] === 'K') {
      monthStarts.push({ date: f[1], rasi: Number(f[2]) });
    } else {
      const date = `20${f[0].slice(0, 2)}-${f[0].slice(2, 4)}-${f[0].slice(4, 6)}`;
      (['tithi', 'nakshatra', 'yoga'] as const).forEach((kind, i) => {
        for (const item of f[i + 1].split(',')) {
          const [n, v] = item.split(':');
          if (v === 'A') continue;
          endings.push({ date, kind, number: Number(n), endMs: istMs(date, Number(v)) });
        }
      });
    }
  }
  return { endings, sankranti, monthStarts };
}
