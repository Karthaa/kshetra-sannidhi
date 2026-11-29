// Tithi, nakshatra, yoga, karana and solar-sign spans: instants when a quantity crosses a boundary.
import type { Convention } from './convention.ts';
import { elongation, norm, siderealMoon, siderealSun } from './astro.ts';

export type SpanKind = 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'rasi';

export interface Span {
  kind: SpanKind;
  /** tithi 1-30, nakshatra 1-27, yoga 1-27, karana 1-60 (position in the lunar month), rasi 0-11 */
  number: number;
  startMs: number;
  endMs: number;
}

interface Quantity {
  value: (ms: number) => number; // degrees, 0..360
  size: number; // degrees per segment
  stepMs: number; // sampling step, shorter than the shortest segment
  first: number; // number of the segment starting at 0 degrees
}

const HOUR = 3_600_000;

function quantity(kind: SpanKind, conv: Convention): Quantity {
  switch (kind) {
    case 'tithi': return { value: elongation, size: 12, stepMs: 2 * HOUR, first: 1 };
    case 'karana': return { value: elongation, size: 6, stepMs: 1 * HOUR, first: 1 };
    case 'nakshatra': return { value: (ms) => siderealMoon(ms, conv), size: 360 / 27, stepMs: 2 * HOUR, first: 1 };
    case 'yoga': return { value: (ms) => norm(siderealMoon(ms, conv) + siderealSun(ms, conv)), size: 360 / 27, stepMs: 2 * HOUR, first: 1 };
    case 'rasi': return { value: (ms) => siderealSun(ms, conv), size: 30, stepMs: 24 * HOUR, first: 0 };
  }
}

const segmentOf = (q: Quantity, ms: number): number => Math.floor(q.value(ms) / q.size + 1e-12);

/** All boundary crossings between startMs and endMs, found by sampling and bisection to 0.1 s. */
export function spans(kind: SpanKind, startMs: number, endMs: number, conv: Convention): Span[] {
  const q = quantity(kind, conv);
  const crossings: { ms: number; seg: number }[] = [];
  let t0 = startMs - q.stepMs * 30; // look back so the first span has a real start
  let s0 = segmentOf(q, t0);
  const stop = endMs + q.stepMs * 30;
  while (t0 < stop) {
    const t1 = t0 + q.stepMs;
    const s1 = segmentOf(q, t1);
    if (s1 !== s0) {
      let lo = t0, hi = t1;
      while (hi - lo > 100) {
        const mid = (lo + hi) / 2;
        if (segmentOf(q, mid) === s0) lo = mid; else hi = mid;
      }
      crossings.push({ ms: hi, seg: s1 });
    }
    t0 = t1; s0 = s1;
  }
  const out: Span[] = [];
  for (let i = 0; i + 1 < crossings.length; i++) {
    const a = crossings[i], b = crossings[i + 1];
    if (b.ms < startMs || a.ms > endMs) continue;
    out.push({ kind, number: a.seg + q.first, startMs: a.ms, endMs: b.ms });
  }
  return out;
}

/** The span of a kind that contains an instant, from a list sorted by time. */
export function spanAt(list: Span[], ms: number): Span | undefined {
  return list.find((s) => s.startMs <= ms && ms < s.endMs);
}
