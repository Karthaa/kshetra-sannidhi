"use client";

import { Calculator, ShieldCheck } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { findPirannal } from "@/app/[lang]/calendar/actions";
import { calendarStrings, type CalendarStrings } from "@/i18n/calendar";
import type { Locale } from "@/i18n/config";
import type { PirannalAnswer, PirannalMonth, PirannalProblem } from "@/lib/calendar-types";

type Name = { en: string; ml: string };

function longDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
function shortDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

const noSubscribe = () => () => {};
const label = "mb-1 block text-[0.92rem] font-semibold";

function Month({ m, star, locale, t }: { m: PirannalMonth; star: string; locale: Locale; t: CalendarStrings }) {
  const p = t.pirannal;
  const name = locale === "ml" ? m.monthMl : m.monthEn;
  const differ = m.atSunrise.length !== 1;
  return (
    <li className="border-t border-line py-5">
      <h3 className="text-[1.2rem] font-semibold">{p.resultsFor(name, m.year)}</h3>
      <p className="text-[0.92rem] text-ink-mute">{p.monthRange(shortDate(m.first, locale), shortDate(m.last, locale))}</p>
      {differ && <p className="mt-3 inline-block rounded-full bg-st-disputed-bg px-2.5 py-0.5 text-[0.84rem] font-semibold text-st-disputed">{t.rulesDiffer}</p>}
      <p className="mt-2 text-[1.08rem]">
        {m.atSunrise.length === 1 && p.one(star, longDate(m.atSunrise[0], locale))}
        {m.atSunrise.length === 2 && p.two(star)}
        {m.atSunrise.length === 0 && p.none(star)}
        {m.atSunrise.length > 2 && p.two(star)}
      </p>
      {m.atSunrise.length > 1 && (
        <ul className="mt-2 list-disc pl-5 font-semibold">
          {m.atSunrise.map((d) => <li key={d}>{longDate(d, locale)}</li>)}
        </ul>
      )}
      <p className="mt-2 text-[0.94rem] text-ink-soft">{m.atSunrise.length === 1 ? p.oneNote : m.atSunrise.length === 0 ? p.noneNote : p.twoNote}</p>
      {m.runs.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-[0.94rem] font-semibold text-ink-soft">{p.runs}</summary>
          <ul className="mt-2 space-y-1 text-[0.94rem] text-ink-soft">
            {m.runs.map((r) => (
              <li key={`${r.fromDate}-${r.fromIst}`} className="tabular">{p.run(`${shortDate(r.fromDate, locale)} ${r.fromIst}`, `${shortDate(r.toDate, locale)} ${r.toIst}`)} {t.ist}</li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function Answer({ a, locale, t }: { a: PirannalAnswer; locale: Locale; t: CalendarStrings }) {
  const p = t.pirannal;
  if (a.kind === "need_time") {
    return (
      <div>
        <p className="font-semibold">{p.needTime}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {a.stars.map((s) => <li key={s.star} className="tabular">{p.starRan(locale === "ml" ? s.starMl : s.starEn, s.fromIst, s.toIst)}</li>)}
        </ul>
        {a.monthChanges && <p className="mt-2 text-ink-soft">{p.needTimeMonth}</p>}
      </div>
    );
  }
  const star = locale === "ml" ? a.starMl : a.starEn;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <div><dt className="text-[0.86rem] font-semibold text-ink-mute">{p.yourStar}</dt><dd className="text-[1.15rem] font-semibold">{star}</dd></div>
          <div><dt className="text-[0.86rem] font-semibold text-ink-mute">{p.yourMonth}</dt><dd className="text-[1.15rem] font-semibold">{locale === "ml" ? a.monthMl : a.monthEn}</dd></div>
        </dl>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-[0.8rem] font-semibold text-ink-soft">
          <Calculator size={14} aria-hidden="true" className="text-accent" />
          {t.calculated}
        </span>
      </div>
      {a.from === "birth" && <p className="mt-2 text-[0.92rem] text-ink-mute">{p.fromBirth}</p>}
      <ol className="mt-4 border-b border-line">
        {a.months.map((m) => <Month key={`${m.year}-${m.month}`} m={m} star={star} locale={locale} t={t} />)}
      </ol>
    </div>
  );
}

export function PirannalFinder({ locale, stars, months, places, today }: { locale: Locale; stars: readonly Name[]; months: readonly Name[]; places: { code: string; name: string }[]; today: string }) {
  const t = calendarStrings(locale);
  const p = t.pirannal;
  const id = useId();
  const [mode, setMode] = useState<"star" | "birth">("star");
  const [form, setForm] = useState({ star: "", month: "", birthDate: "", birthTime: "", place: "thrissur" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<PirannalProblem | null>(null);
  const [answer, setAnswer] = useState<PirannalAnswer | null>(null);
  const result = useRef<HTMLDivElement>(null);
  // The finder works in the browser; until the page is ready, the button waits rather than reloading the page.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setProblem(null);
    if (mode === "star" && !form.star) return setProblem("star");
    if (mode === "star" && !form.month) return setProblem("month");
    if (mode === "birth" && (!form.birthDate || form.birthDate > today || form.birthDate < "1900-01-01")) return setProblem("date");
    setBusy(true);
    try {
      const r = await findPirannal(
        mode === "star"
          ? { mode, star: Number(form.star), month: Number(form.month), place: form.place }
          : { mode, birthDate: form.birthDate, birthTime: form.birthTime || undefined, place: form.place },
      );
      if (r.ok) {
        setAnswer(r.answer);
        requestAnimationFrame(() => result.current?.focus());
      } else {
        setAnswer(null);
        setProblem(r.error);
      }
    } catch {
      setAnswer(null);
      setProblem("unavailable");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <form onSubmit={submit} aria-label={p.title} className="h-fit rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-card md:p-6" noValidate>
        <fieldset>
          <legend className={label}>{p.how}</legend>
          <div className="mt-1 space-y-1.5">
            {(["star", "birth"] as const).map((m) => (
              <label key={m} className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input type="radio" name={`${id}-mode`} value={m} checked={mode === m} onChange={() => { setMode(m); setProblem(null); }} className="size-4 accent-[var(--color-brand)]" />
                <span>{m === "star" ? p.byStar : p.byBirth}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {mode === "star" ? (
          <div className="mt-5 grid gap-4">
            <div>
              <label htmlFor={`${id}-star`} className={label}>{p.star}</label>
              <select id={`${id}-star`} className="field" value={form.star} onChange={set("star")} aria-invalid={problem === "star" || undefined}>
                <option value="">{p.choose}</option>
                {stars.map((s, i) => <option key={s.en} value={i + 1}>{locale === "ml" ? `${s.ml} (${s.en})` : `${s.en} (${s.ml})`}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-month`} className={label}>{p.month}</label>
              <select id={`${id}-month`} className="field" value={form.month} onChange={set("month")} aria-invalid={problem === "month" || undefined}>
                <option value="">{p.choose}</option>
                {months.map((m, i) => <option key={m.en} value={i + 1}>{locale === "ml" ? `${m.ml} (${m.en})` : `${m.en} (${m.ml})`}</option>)}
              </select>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-4">
            <div>
              <label htmlFor={`${id}-date`} className={label}>{p.birthDate}</label>
              <input id={`${id}-date`} type="date" min="1900-01-01" max={today} className="field" value={form.birthDate} onChange={set("birthDate")} autoComplete="bday" aria-invalid={problem === "date" || undefined} />
            </div>
            <div>
              <label htmlFor={`${id}-time`} className={label}>{p.birthTime}</label>
              <input id={`${id}-time`} type="time" className="field" value={form.birthTime} onChange={set("birthTime")} aria-describedby={`${id}-time-hint`} aria-invalid={problem === "time" || undefined} />
              <p id={`${id}-time-hint`} className="mt-1 text-[0.86rem] text-ink-mute">{p.birthTimeHint}</p>
            </div>
          </div>
        )}

        <div className="mt-4">
          <label htmlFor={`${id}-place`} className={label}>{p.place}</label>
          <select id={`${id}-place`} className="field" value={form.place} onChange={set("place")}>
            {places.map((pl) => <option key={pl.code} value={pl.code}>{pl.name}</option>)}
          </select>
        </div>

        {problem && <p role="alert" className="mt-4 rounded-[var(--radius-control)] bg-st-disputed-bg px-4 py-3 text-[0.96rem] font-semibold text-st-disputed">{p.errors[problem]}</p>}

        <button type="submit" className="btn btn-primary mt-5 w-full" disabled={busy || !ready} aria-busy={busy || undefined}>{busy ? p.working : p.submit}</button>
        <p className="mt-4 flex gap-2 text-[0.86rem] text-ink-soft"><ShieldCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />{p.privacy}</p>
      </form>

      <div ref={result} tabIndex={-1} aria-live="polite" className="min-w-0 outline-none">
        {answer && <Answer a={answer} locale={locale} t={t} />}
      </div>
    </div>
  );
}
