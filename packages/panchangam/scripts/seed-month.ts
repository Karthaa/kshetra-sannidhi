// Writes SQL that loads one calculated month into the 0008 tables, for staging only.
//   node scripts/seed-month.ts 2026-11 > out.sql
// Every row is "calculated": runs start unvalidated and observance dates start pending.
import { createHash } from 'node:crypto';
import {
  KS_DRIK_LAHIRI_V1 as conv, LOCATIONS, DEFAULT_LOCATION, panchangDay, spans, ekadashiDates, moonDays, pradoshamDays,
  addDays, istMidnight,
} from '../src/index.ts';

const month = process.argv[2] ?? '2026-11';
const from = `${month}-01`;
const last = addDays(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 10), -1);
const GENERATOR = '0.1.0';
const generatedAt = new Date().toISOString();
const q = (v: unknown): string => (v === null || v === undefined ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const iso = (ms: number) => new Date(ms).toISOString();
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const uuidFrom = (s: string) => { const h = sha(s); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };

// Spans that touch the month in IST, with a day either side.
const spanRows = (['tithi', 'nakshatra', 'yoga', 'karana', 'rasi'] as const).flatMap((kind) =>
  spans(kind, istMidnight(addDays(from, -1)), istMidnight(addDays(last, 2)), conv)
    .map((s) => ({ kind, number: s.number, starts_at: iso(s.startMs), ends_at: iso(s.endMs) })));
const dayRows: Record<string, unknown>[] = [];
for (let d = from; d <= last; d = addDays(d, 1)) {
  const p = panchangDay(d, DEFAULT_LOCATION, conv);
  dayRows.push({ civil_date: d, ml_year: p.malayalam.year, ml_month: p.malayalam.month, ml_day: p.malayalam.day,
    month_rule_differs: p.malayalam.ruleDiffers, sunrise: iso(p.sunriseMs), sunset: iso(p.sunsetMs),
    tithi_at_sunrise: p.tithi.number, nakshatra_at_sunrise: p.nakshatra.number, yoga_at_sunrise: p.yoga.number, karana_at_sunrise: p.karana.number });
}
const obs = [
  ...ekadashiDates(from, last, DEFAULT_LOCATION, conv).flatMap((e) => [
    { type: 'ekadashi', date: e.date, rule: conv.ekadashiRule, note: e.note, group: `ekadashi-${e.tithi}-${e.date}` },
    ...Object.entries(e.alternatives ?? {}).map(([rule, date]) => ({ type: 'ekadashi', date, rule, note: e.note, group: `ekadashi-${e.tithi}-${e.date}` })),
  ]),
  ...moonDays(from, last, DEFAULT_LOCATION, conv).map((m) => ({ type: m.type, date: m.date, rule: m.basis, note: m.note, group: null })),
  ...pradoshamDays(from, last, DEFAULT_LOCATION, conv).map((m) => ({ type: 'pradosham', date: m.date, rule: m.basis, note: undefined, group: null })),
];

const spanSum = sha(JSON.stringify(spanRows)), daySum = sha(JSON.stringify(dayRows));
const spanRun = uuidFrom(`spans|${conv.code}|${month}|${spanSum}`), dayRun = uuidFrom(`days|${conv.code}|${DEFAULT_LOCATION.code}|${month}|${daySum}`);
const out: string[] = [];
out.push(`-- Calculated month ${month}, convention ${conv.code}, ${conv.library.name} ${conv.library.version}, generator ${GENERATOR}, generated ${generatedAt}.`);
out.push(`-- Staging only. Spans ${spanRows.length} (sha256 ${spanSum}), days ${dayRows.length} for ${DEFAULT_LOCATION.code} (sha256 ${daySum}), observance candidates ${obs.length}.`);
out.push(`insert into public.pc_conventions (code, label, library_name, library_version, ayanamsa_at_epoch, ayanamsa_epoch_jd, sunrise_altitude_deg, sunrise_definition, month_start_rule, ekadashi_rule, arunodaya_minutes, calibration_note) values (${[
  conv.code, conv.label, conv.library.name, conv.library.version, conv.ayanamsaAtEpoch, conv.ayanamsaEpochJd, Number(conv.sunriseAltitude.toFixed(5)),
  "Sun's upper limb on the horizon: refraction 31', semi-diameter 16' (as the Rashtriya Panchang)", conv.monthStartRule, conv.ekadashiRule, conv.arunodayaMinutes,
  'Swiss Ephemeris Lahiri value plus nutation. Checked 2026-11-29 against the Rashtriya Panchang 2026-27: 400 tithi, 390 nakshatra, 418 yoga endings and 15 sankranti times within 1 minute.',
].map(q).join(', ')}) on conflict (code) do nothing;`);
for (const l of Object.values(LOCATIONS)) {
  out.push(`insert into public.pc_locations (code, name_en, name_ml, latitude, longitude, elevation_m, is_default) values (${[l.code, l.nameEn, l.nameMl, l.latitude, l.longitude, l.elevationM, l.code === DEFAULT_LOCATION.code].map(q).join(', ')}) on conflict (code) do nothing;`);
}
const run = (id: string, loc: string | null, sum: string, n: number) =>
  `insert into public.pc_generation_runs (id, convention_code, location_code, covers_from, covers_to, library_name, library_version, generator_version, generated_at, checksum_sha256, row_count) values (${[id, conv.code, loc, from, last, conv.library.name, conv.library.version, GENERATOR, generatedAt, sum, n].map(q).join(', ')}) on conflict (id) do nothing;`;
out.push(run(spanRun, null, spanSum, spanRows.length));
out.push(run(dayRun, DEFAULT_LOCATION.code, daySum, dayRows.length));
out.push('insert into public.pc_spans (convention_code, run_id, kind, number, starts_at, ends_at) values');
out.push(spanRows.map((s) => `  (${[conv.code, spanRun, s.kind, s.number, s.starts_at, s.ends_at].map(q).join(', ')})`).join(',\n') + '\non conflict (convention_code, kind, starts_at) do nothing;');
const cols = Object.keys(dayRows[0]);
out.push(`insert into public.pc_days (convention_code, location_code, run_id, ${cols.join(', ')}) values`);
out.push(dayRows.map((r) => `  (${[conv.code, DEFAULT_LOCATION.code, dayRun, ...cols.map((c) => r[c])].map(q).join(', ')})`).join(',\n') + '\non conflict do nothing;');
const types = [
  ['ekadashi', 'Ekadashi', 'ഏകാദശി', '["sunrise","arunodaya","six-nazhika"]', 'arunodaya'],
  ['pradosham', 'Pradosham', 'പ്രദോഷം', '["trayodashi-at-sunset"]', 'trayodashi-at-sunset'],
  ['pournami', 'Pournami', 'പൗർണ്ണമി', '["tithi-at-sunrise"]', 'tithi-at-sunrise'],
  ['amavasya', 'Amavasya', 'അമാവാസി', '["tithi-at-sunrise"]', 'tithi-at-sunrise'],
];
for (const t of types) out.push(`insert into public.pc_observance_types (code, name_en, name_ml, rule_variants, default_rule) values (${t.map(q).join(', ')}) on conflict (code) do nothing;`);
out.push('insert into public.pc_observance_dates (id, type_code, civil_date, location_code, origin, run_id, rule_variant, conflict_group, note) values');
out.push(obs.map((o) => `  (${[uuidFrom(`obs|${conv.code}|${o.type}|${o.date}|${o.rule}`), o.type, o.date, DEFAULT_LOCATION.code, 'computed', dayRun, o.rule,
  o.group ? uuidFrom(`group|${o.group}`) : null, o.note ? `calculated: ${o.note}` : 'calculated, confirm with the temple'].map(q).join(', ')})`).join(',\n') + '\non conflict (id) do nothing;');
// The staging inbox runs this text inside one function call, so it is one transaction already.
console.log(out.join('\n'));
