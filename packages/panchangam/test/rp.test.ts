// Compares the engine with the Rashtriya Panchang 2026-27 (Positional Astronomy Centre, IMD).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFixture, istMs } from './rp-fixture.ts';
import { spans, monthStarts, KS_DRIK_LAHIRI_V1 as conv, LOCATIONS } from '../src/index.ts';

const fx = readFixture();
const from = istMs('2026-03-15') - 3 * 86_400_000;
const to = istMs('2027-04-23');
const MIN = 60_000;

for (const kind of ['tithi', 'nakshatra', 'yoga'] as const) {
  test(`${kind} endings match the Rashtriya Panchang within 1 minute`, () => {
    const mine = spans(kind, from, to, conv);
    const theirs = fx.endings.filter((e) => e.kind === kind);
    assert.ok(theirs.length > 350, `fixture has ${theirs.length} ${kind} endings`);
    const misses: string[] = [];
    let worst = 0;
    for (const e of theirs) {
      const m = mine.find((s) => s.number === e.number && Math.abs(s.endMs - e.endMs) < 6 * 3_600_000);
      // Printed minutes are rounded: allow up to 1 minute either side.
      const diff = m ? Math.abs(m.endMs - e.endMs) / MIN : Infinity;
      worst = Math.max(worst, diff);
      if (diff > 1) misses.push(`${e.date} ${kind} ${e.number}: ${m ? diff.toFixed(2) + ' min' : 'not found'}`);
    }
    assert.deepEqual(misses, [], misses.join('\n'));
    console.log(`  ${kind}: ${theirs.length} endings, worst ${worst.toFixed(2)} min`);
  });
}

test('sankranti times match within 1 minute', () => {
  const mine = spans('rasi', istMs('2026-01-01'), istMs('2027-04-01'), conv);
  assert.equal(fx.sankranti.length, 15);
  for (const s of fx.sankranti) {
    const m = mine.find((x) => x.number === s.rasi && Math.abs(x.startMs - s.ms) < 86_400_000);
    assert.ok(m, `no sankranti for rasi ${s.rasi}`);
    assert.ok(Math.abs(m.startMs - s.ms) <= MIN, `rasi ${s.rasi}: ${((m.startMs - s.ms) / MIN).toFixed(2)} min`);
  }
});

test('Kerala month beginnings equal the Rashtriya Panchang table (rule A)', () => {
  const mine = monthStarts(2026, 2027, LOCATIONS.thrissur, conv);
  assert.equal(fx.monthStarts.length, 12);
  for (const k of fx.monthStarts) {
    const m = mine.find((x) => x.rasi === k.rasi && Math.abs(Date.parse(x.firstDay) - Date.parse(k.date)) < 10 * 86_400_000);
    assert.equal(m?.firstDay, k.date, `rasi ${k.rasi}`);
  }
});
