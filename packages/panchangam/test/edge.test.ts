// Edge cases chosen during the Phase A research (see the research report, sections 4 and 6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  panchangDay, malayalamDate, monthStarts, ekadashiDates, moonDays, pradoshamDays,
  KS_DRIK_LAHIRI_V1 as conv, LOCATIONS, nazhika,
} from '../src/index.ts';

const T = LOCATIONS.thrissur;

test('Makaram 1 of 1201 is 15 Jan 2026 (sankramam after three fifths of daytime)', () => {
  const m = malayalamDate('2026-01-15', T, conv);
  assert.deepEqual([m.year, m.monthEn, m.day], [1201, 'Makaram', 1]);
  assert.equal(malayalamDate('2026-01-14', T, conv).monthEn, 'Dhanu');
  assert.equal(m.ruleDiffers, false);
  assert.equal(malayalamDate('2026-01-14', T, conv).ruleDiffers, true, 'the sunset rule starts Makaram a day earlier');
});

test('Medam 1 of 2027 is 15 Apr under rule A and 14 Apr under the sunset rule (open question: Vishu)', () => {
  const medam = monthStarts(2027, 2027, T, conv).find((m) => m.month === 9 && m.firstDay.startsWith('2027'));
  assert.equal(medam?.firstDay, '2027-04-15');
  assert.deepEqual(medam?.alternative, { rule: 'sunset', firstDay: '2027-04-14' });
});

test('Kollavarsham 1202 begins on 17 Aug 2026', () => {
  const a = malayalamDate('2026-08-16', T, conv), b = malayalamDate('2026-08-17', T, conv);
  assert.deepEqual([a.year, a.monthEn, a.day], [1201, 'Karkidakam', 31]);
  assert.deepEqual([b.year, b.monthEn, b.day, b.isMonthStart], [1202, 'Chingam', 1, true]);
  assert.equal(malayalamDate('2026-12-31', T, conv).year, 1202);
  assert.equal(malayalamDate('2027-01-20', T, conv).year, 1202);
});

test('Guruvayur Ekadasi 2026: 21 Nov under the arunodaya and sunrise rules, 20 Nov under the six-nazhika rule', () => {
  const pick = (rule: 'sunrise' | 'arunodaya' | 'six-nazhika') =>
    ekadashiDates('2026-11-15', '2026-11-25', T, conv, rule).filter((e) => e.paksha === 'shukla').map((e) => e.date);
  assert.deepEqual(pick('arunodaya'), ['2026-11-21']);
  assert.deepEqual(pick('sunrise'), ['2026-11-21']);
  assert.deepEqual(pick('six-nazhika'), ['2026-11-20']);
  const def = ekadashiDates('2026-11-15', '2026-11-25', T, conv).find((e) => e.paksha === 'shukla');
  assert.deepEqual(def?.alternatives, { 'six-nazhika': '2026-11-20' });
});

test('skipped tithis: Dwadashi on 21 Nov and Krishna Panchami on 28 Nov 2026', () => {
  const d21 = panchangDay('2026-11-21', T, conv);
  assert.equal(d21.tithi.number, 11);
  assert.ok(d21.skipped.some((s) => s.kind === 'tithi' && s.number === 12));
  const d28 = panchangDay('2026-11-28', T, conv);
  assert.equal(d28.tithi.number, 19);
  assert.ok(d28.skipped.some((s) => s.kind === 'tithi' && s.number === 20));
  assert.equal(panchangDay('2026-11-29', T, conv).tithi.number, 21);
});

test('repeated elements: Navami at the sunrises of 18 and 19 Nov, Chothi on 8 and 9 Nov 2026', () => {
  const a = panchangDay('2026-11-18', T, conv), b = panchangDay('2026-11-19', T, conv);
  assert.equal(a.tithi.number, 9); assert.equal(b.tithi.number, 9);
  assert.equal(a.tithi.coversNextSunrise, true);
  const c = panchangDay('2026-11-08', T, conv), d = panchangDay('2026-11-09', T, conv);
  assert.equal(c.nakshatra.nameEn, 'Chothi'); assert.equal(d.nakshatra.nameEn, 'Chothi');
});

test('a day carries its provenance and is never marked verified', () => {
  const p = panchangDay('2026-11-21', T, conv, new Date('2026-11-29T00:00:00Z'));
  assert.equal(p.provenance.convention, 'KS-Drik-Lahiri-v1');
  assert.equal(p.provenance.library, 'astronomy-engine 2.1.19');
  assert.equal(p.provenance.timeZone, 'Asia/Kolkata');
  assert.equal(p.provenance.location.code, 'thrissur');
  assert.equal(p.provenance.generatedAt, '2026-11-29T00:00:00.000Z');
  assert.equal(p.provenance.validationStatus, 'calculated');
});

test('leap day 2028-02-29 is a normal Panchangam day', () => {
  const p = panchangDay('2028-02-29', T, conv);
  assert.equal(p.weekday.en, 'Tuesday');
  assert.equal(p.malayalam.monthEn, 'Kumbham');
  assert.equal(p.malayalam.year, 1203);
  const next = panchangDay('2028-03-01', T, conv);
  assert.equal(next.malayalam.day, p.malayalam.day + 1);
});

test('reference locations differ in sunrise but share the 2026 day elements except where a boundary is near sunrise', () => {
  let differ = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
    const a = panchangDay(d, T, conv), b = panchangDay(d, LOCATIONS.thiruvananthapuram, conv);
    assert.notEqual(a.sunriseMs, b.sunriseMs);
    if (a.tithi.number !== b.tithi.number || a.nakshatra.number !== b.nakshatra.number) differ++;
  }
  assert.equal(differ, 0);
});

test('nazhika arithmetic', () => {
  assert.equal(nazhika(0, 24 * 60_000).text, '1-00');
  assert.equal(nazhika(0, 24 * 60 * 60_000).text, '60-00');
  assert.equal(nazhika(0, 90 * 60_000).text, '3-45');
});

test('Pournami, Amavasya and Pradosham in November 2026', () => {
  assert.deepEqual(moonDays('2026-11-01', '2026-11-30', T, conv).map((m) => `${m.type} ${m.date}`), ['amavasya 2026-11-09', 'pournami 2026-11-24']);
  assert.deepEqual(pradoshamDays('2026-11-01', '2026-11-30', T, conv).map((m) => m.date), ['2026-11-06', '2026-11-22']);
});
