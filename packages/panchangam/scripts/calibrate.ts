// Fits the Lahiri ayanamsa constant to the Rashtriya Panchang 2026-27 sankranti and nakshatra times.
// Usage: node scripts/calibrate.ts
import { KS_DRIK_LAHIRI_V1, type Convention } from '../src/convention.ts';
import { spans } from '../src/spans.ts';
import { readFixture } from '../test/rp-fixture.ts';

const { endings, sankranti } = readFixture();
const start = Date.UTC(2026, 0, 1), end = Date.UTC(2027, 3, 25);
const MIN = 60_000;
const OFF = Number(process.env.OFF ?? 0); // 0 if the Panchang rounds to the nearest minute, 30000 if it truncates

function score(a: number) {
  const conv: Convention = { ...KS_DRIK_LAHIRI_V1, ayanamsaAtEpoch: a };
  const rasi = spans('rasi', start, end, conv);
  // RP prints minutes; a printed h:mm covers [h:mm, h:mm+1). Compare our instant with the middle.
  const sDiff = sankranti.map((s) => {
    const ours = rasi.find((r) => r.number === s.rasi && Math.abs(r.startMs - s.ms) < 2 * 86_400_000);
    return ours ? (ours.startMs - (s.ms + OFF)) / MIN : NaN;
  });
  const nak = spans('nakshatra', Date.UTC(2026, 2, 20), Date.UTC(2027, 3, 22), conv);
  const nDiff = endings.filter((e) => e.kind === 'nakshatra').map((e) => {
    const ours = nak.find((s) => s.number === e.number && Math.abs(s.endMs - e.endMs) < 6 * 3_600_000);
    return ours ? (ours.endMs - (e.endMs + OFF)) / MIN : NaN;
  });
  const mean = (x: number[]) => x.reduce((p, c) => p + c, 0) / x.length;
  return { a, sMean: mean(sDiff), sMax: Math.max(...sDiff.map(Math.abs)), nMean: mean(nDiff), nMax: Math.max(...nDiff.map(Math.abs)), nanS: sDiff.filter(Number.isNaN).length, nanN: nDiff.filter(Number.isNaN).length };
}

for (const arcsec of [-6, -3, 0, 3, 6, 9, 12, 15, 18]) {
  const r = score(23.245524743 + arcsec / 3600);
  console.log(arcsec.toString().padStart(3), 'sankranti mean', r.sMean.toFixed(2), 'max', r.sMax.toFixed(2), '| nakshatra mean', r.nMean.toFixed(2), 'max', r.nMax.toFixed(2), r.nanS, r.nanN);
}
