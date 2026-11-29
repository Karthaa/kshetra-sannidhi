"use client";

import { ExternalLink, RefreshCw, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { deskResourceDecide, deskResourceSupport, deskResources } from "@/app/[lang]/desk/actions";
import type { Locale } from "@/i18n/config";
import type { DeskStrings } from "@/i18n/desk";
import { CLAIMS_SUPPORT, REASON_MAX, RESOURCE_STATES, readResourceDecision, type ClaimsSupport, type ResourceState } from "@/lib/desk/rules";
import type { ClaimsSupportResult, DeskResource, DeskUser, ResourceDecideResult, ResourceQueue as Queue, ResourceQueueResult } from "@/lib/desk/types";
import { safeHttpUrl, siteName } from "@/lib/format";
import { AddResource } from "./AddResource";
import { Fact, alertBox, label, noteBox, when } from "./parts";

// Outside resources in the editor's desk: videos, articles, photographs and other material found
// elsewhere. Every member of staff may read them; an editor decides whether readers see them.

/** A word from one of the fixed lists, or the database's own value when the list has no word for it. */
function word<T extends Record<string, string>>(words: T, key: string): string {
  return (words as Record<string, string>)[key] ?? key;
}

const LANGUAGE_NAMES: Record<string, { en: string; ml: string }> = {
  ml: { en: "Malayalam", ml: "മലയാളം" },
  en: { en: "English", ml: "ഇംഗ്ലീഷ്" },
  ta: { en: "Tamil", ml: "തമിഴ്" },
  hi: { en: "Hindi", ml: "ഹിന്ദി" },
  sa: { en: "Sanskrit", ml: "സംസ്കൃതം" },
  kn: { en: "Kannada", ml: "കന്നഡ" },
  tu: { en: "Tulu", ml: "തുളു" },
};

function languages(codes: string[], locale: Locale): string {
  return codes.map((c) => LANGUAGE_NAMES[c]?.[locale] ?? c).join(", ");
}

function duration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** A publication date only as precisely as it was recorded. */
function published(iso: string, precision: "day" | "month" | "year" | null, locale: Locale): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  const options: Intl.DateTimeFormatOptions =
    precision === "year" ? { year: "numeric" } : precision === "month" ? { year: "numeric", month: "long" } : { year: "numeric", month: "long", day: "numeric" };
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", { ...options, timeZone: "UTC" }).format(d);
}

export function ResourceQueue({ locale, t, user, onSignedOut }: { locale: Locale; t: DeskStrings; user: DeskUser; onSignedOut: (sessionEnded: boolean) => void }) {
  const r = t.resources;
  const [queue, setQueue] = useState<Queue | null>(null);
  const [shown, setShown] = useState<ResourceState>("pending");
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const noticeLine = useRef<HTMLParagraphElement>(null);
  // Each request has a number, so an answer that arrives after a newer request is dropped.
  const latest = useRef(0);
  // A new form after each complete addition, so the same resource is not added twice by accident.
  const [form, setForm] = useState(0);

  const take = useCallback(
    (mine: number, result: ResourceQueueResult) => {
      if (mine !== latest.current) return;
      if (result.ok) {
        setQueue(result.queue);
        setShown(result.queue.shown);
        setPhase("ready");
      } else if (result.error === "signed_out") onSignedOut(true);
      else setPhase("failed");
    },
    [onSignedOut],
  );

  const fetchList = useCallback(
    (state: ResourceState): Promise<void> => {
      const mine = ++latest.current;
      return deskResources(state).then(
        (result) => take(mine, result),
        () => take(mine, { ok: false, error: "unavailable" }),
      );
    },
    [take],
  );

  useEffect(() => {
    const mine = ++latest.current;
    deskResources("pending").then(
      (result) => take(mine, result),
      () => take(mine, { ok: false, error: "unavailable" }),
    );
  }, [take]);

  function show(state: ResourceState) {
    setNotice(null);
    setShown(state);
    setPhase("loading");
    void fetchList(state);
  }

  async function settled(item: DeskResource, message: string) {
    setPhase("loading");
    await fetchList(shown);
    setNotice(`${message}: ${item.title}`);
    noticeLine.current?.focus();
  }

  async function added(message: string, complete: boolean) {
    if (complete) setForm((n) => n + 1);
    setShown("pending");
    setPhase("loading");
    await fetchList("pending");
    setNotice(message);
    noticeLine.current?.focus();
  }

  return (
    <div>
      <p className="measure mt-3 text-ink-soft">{r.standing}</p>
      {!user.canDecideResources && <p className="measure mt-3 text-ink-soft">{r.decide.noRights}</p>}
      <AddResource key={form} locale={locale} t={t} onAdded={added} onSignedOut={onSignedOut} />

      <div role="group" aria-label={r.listsLabel} className="mt-6 flex flex-wrap gap-2">
        {RESOURCE_STATES.map((s) => (
          <button key={s} type="button" aria-pressed={shown === s} onClick={() => show(s)} className={`btn btn-sm ${shown === s ? "btn-primary" : "btn-secondary"}`}>
            {r.states[s]}
            {queue && <>{" "}<span className="tabular font-normal" lang="en">{queue.counts[s]}</span></>}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[0.9rem] text-ink-mute">{r.stateHelp[shown]}</p>

      <p ref={noticeLine} tabIndex={-1} role="status" className={notice ? `${noteBox} mt-5 focus:outline-none` : "sr-only"}>
        {notice}
      </p>

      {phase === "loading" && <p role="status" className="skeleton mt-6 rounded-[var(--radius-card)] px-4 py-6 text-ink-soft">{r.loading}</p>}
      {phase === "failed" && (
        <div className="mt-6">
          <p role="alert" className={alertBox}>{r.loadFailed}</p>
          <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => show(shown)}>
            <RefreshCw size={16} aria-hidden="true" />
            {r.reload}
          </button>
        </div>
      )}
      {phase === "ready" && queue && (
        <>
          {queue.items.length === 0 ? (
            <p className="mt-6 rounded-[var(--radius-card)] border border-dashed border-line-strong px-5 py-8 text-ink-soft">{r.empty}</p>
          ) : (
            <ul className="mt-6 border-b border-line">
              {queue.items.map((item) => (
                <li key={`${item.id}:${item.state}:${item.decisions[0]?.decidedAt ?? ""}`} className="border-t border-line py-6">
                  <Resource item={item} locale={locale} t={t} user={user} onSettled={settled} onSignedOut={onSignedOut} />
                </li>
              ))}
            </ul>
          )}
          {queue.more && <p className="mt-4 text-[0.9rem] text-ink-mute">{r.more}</p>}
        </>
      )}
    </div>
  );
}

export function Resource({
  item, locale, t, user, onSettled, onSignedOut,
}: {
  item: DeskResource;
  locale: Locale;
  t: DeskStrings;
  user: DeskUser;
  onSettled: (item: DeskResource, message: string) => void;
  onSignedOut: (sessionEnded: boolean) => void;
}) {
  const r = t.resources;
  const id = useId();
  const link = safeHttpUrl(item.url);
  const creatorLink = safeHttpUrl(item.creatorUrl);

  return (
    <article aria-labelledby={`${id}-title`}>
      <p className="text-[0.88rem] font-semibold uppercase tracking-[0.04em] text-ink-mute">
        {word(r.kinds, item.kind)} · {word(r.providers, item.provider)}
      </p>
      <h3 id={`${id}-title`} className="h-sub mt-1" lang={item.titleLanguage ?? undefined}>{item.title}</h3>
      <p className="mt-1 text-[0.92rem] text-ink-mute">
        {item.creatorName || item.publisherName ? <span>{item.creatorName ?? item.publisherName}</span> : <span>{r.unknown}</span>}
        {" · "}
        {r.added}: {when(item.createdAt, locale)}
      </p>

      {/* A restriction is the first thing an editor sees, before anything about the resource itself. */}
      {item.restricted && (
        <p role="note" className={`${alertBox} mt-3 flex gap-2`}>
          <ShieldAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{r.restricted}</span>
        </p>
      )}
      {item.nature === "promotional" && <p className="mt-3 text-[0.94rem] text-ink-soft">{r.promotional}</p>}

      {link && (
        <p className="mt-3">
          <a href={link} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="link-quiet font-semibold">
            {r.open}
            <ExternalLink size={14} aria-hidden="true" className="ml-1 inline align-[-2px]" />
            <span className="sr-only"> ({r.newTab})</span>
          </a>
        </p>
      )}

      <details className="group mt-3">
        <summary className="inline-flex min-h-11 items-center font-semibold text-brand underline decoration-line-strong underline-offset-4">
          {r.read}
          <span className="sr-only">: {item.title}</span>
        </summary>

        <dl className="mt-3 border-y border-line py-2">
          <Fact name={r.facts.records}>
            {item.sites.length === 0 ? (
              r.noRecords
            ) : (
              <ul className="space-y-1">
                {item.sites.map((s, i) => {
                  const name = siteName({ name_en: s.nameEn, name_ml: s.nameMl }, locale);
                  return (
                    <li key={`${s.slug ?? "site"}-${i}`}>
                      {s.isPublic && s.slug ? (
                        <a href={`/${locale}/temples/${s.slug}`} className="link-quiet" lang={name.lang}>{name.text}</a>
                      ) : (
                        <>
                          <span lang={name.lang}>{name.text}</span> <span className="text-ink-mute">({r.recordHidden})</span>
                        </>
                      )}
                      {s.relevance === "covers_in_part" && <span className="text-ink-mute"> ({r.coversInPart})</span>}
                    </li>
                  );
                })}
              </ul>
            )}
          </Fact>
          <Fact name={r.facts.source}>
            <span className="break-all" lang="en">{item.url}</span>
          </Fact>
          <Fact name={r.facts.creator}>
            {item.creatorName ? (
              creatorLink ? (
                <a href={creatorLink} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="link-quiet">
                  {item.creatorName}
                  <span className="sr-only"> ({r.newTab})</span>
                </a>
              ) : (
                item.creatorName
              )
            ) : (
              r.unknown
            )}
          </Fact>
          <Fact name={r.facts.publisher}>
            {item.publisherName ?? r.unknown} <span className="text-ink-mute">({word(r.publisherTypes, item.publisherType)})</span>
          </Fact>
          <Fact name={r.facts.published}>{item.publishedOn ? published(item.publishedOn, item.publishedPrecision, locale) : r.unknown}</Fact>
          <Fact name={r.facts.language}>{item.languageCodes.length ? languages(item.languageCodes, locale) : r.unknown}</Fact>
          {item.durationSeconds !== null && <Fact name={r.facts.duration}><span className="tabular" lang="en">{duration(item.durationSeconds)}</span></Fact>}
          <Fact name={r.facts.nature}>{word(r.natures, item.nature)}</Fact>
          <Fact name={r.facts.topics}>{item.topics.length ? item.topics.map((x) => word(r.topicNames, x)).join(", ") : r.unknown}</Fact>
          <Fact name={r.facts.licence}>{item.licence ?? r.unknown}</Fact>
          <Fact name={r.facts.embedding}>{item.embedAllowed === null ? r.unknown : item.embedAllowed ? r.embedYes : r.embedNo}</Fact>
          {item.notes && (
            <>
              <Fact name={r.facts.seen}>{word(r.contentSeen, item.notes.contentSeen)}</Fact>
              {item.notes.claimsToCheck && <Fact name={r.facts.claims}><span className="block whitespace-pre-wrap">{item.notes.claimsToCheck}</span></Fact>}
              {item.notes.sensitivityNote && <Fact name={r.facts.sensitivity}><span className="block whitespace-pre-wrap">{item.notes.sensitivityNote}</span></Fact>}
              {item.notes.rightsNote && <Fact name={r.facts.rights}><span className="block whitespace-pre-wrap">{item.notes.rightsNote}</span></Fact>}
              {item.notes.researchNotes && <Fact name={r.facts.notes}><span className="block whitespace-pre-wrap">{item.notes.researchNotes}</span></Fact>}
            </>
          )}
          {item.decisions.length > 0 && (
            <Fact name={r.facts.history}>
              <ol className="space-y-2">
                {item.decisions.map((d, i) => (
                  <li key={`${d.decidedAt}-${i}`}>
                    <span className="font-semibold">{r.states[d.decision]}</span>, {when(d.decidedAt, locale)}
                    {d.decidedByName && <>, {r.by} {d.decidedByName}</>}
                    {d.seenByEditor && <span className="text-ink-mute"> ({r.seenByEditor})</span>}
                    <span className="mt-0.5 block whitespace-pre-wrap text-ink-soft">{d.reason}</span>
                  </li>
                ))}
              </ol>
            </Fact>
          )}
        </dl>

        <Support item={item} t={t} user={user} onSettled={onSettled} onSignedOut={onSignedOut} />
        {user.canDecideResources && <Decide item={item} t={t} onSettled={onSettled} onSignedOut={onSignedOut} />}
      </details>
    </article>
  );
}

function Support({
  item, t, user, onSettled, onSignedOut,
}: {
  item: DeskResource;
  t: DeskStrings;
  user: DeskUser;
  onSettled: (item: DeskResource, message: string) => void;
  onSignedOut: (sessionEnded: boolean) => void;
}) {
  const s = t.resources.support;
  const id = useId();
  const was: ClaimsSupport = item.notes?.claimsSupport ?? "not_assessed";
  const [support, setSupport] = useState<ClaimsSupport>(was);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof s.errors | null>(null);
  // After approval only an editor may change a resource; the database says the same.
  const locked = item.state === "approved" && !user.canDecideResources;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    let result: ClaimsSupportResult;
    try {
      result = await deskResourceSupport({ id: item.id, support });
    } catch {
      result = { ok: false, error: "unavailable" };
    }
    setBusy(false);
    if (result.ok) onSettled(item, s.done);
    else if (result.error === "signed_out") onSignedOut(true);
    else setProblem(result.error);
  }

  return (
    <form onSubmit={save} className="mt-5 max-w-xl space-y-3" noValidate>
      <div>
        <label htmlFor={`${id}-support`} className={label}>
          {s.legend}
          <span className="mt-0.5 block text-[0.86rem] font-normal text-ink-mute">{s.hint}</span>
        </label>
        <select id={`${id}-support`} className="field" value={support} onChange={(e) => setSupport(e.target.value as ClaimsSupport)} disabled={locked}>
          {CLAIMS_SUPPORT.map((v) => (
            <option key={v} value={v}>{s.values[v]}</option>
          ))}
        </select>
      </div>
      {problem && <p role="alert" className={alertBox}>{s.errors[problem]}</p>}
      {!locked && (
        <button type="submit" className="btn btn-secondary btn-sm" disabled={busy || support === was} aria-busy={busy}>
          {busy ? s.sending : s.submit}
        </button>
      )}
    </form>
  );
}

const CHOICES: ResourceState[] = ["approved", "on_hold", "rejected", "pending"];

function Decide({
  item, t, onSettled, onSignedOut,
}: {
  item: DeskResource;
  t: DeskStrings;
  onSettled: (item: DeskResource, message: string) => void;
  onSignedOut: (sessionEnded: boolean) => void;
}) {
  const d = t.resources.decide;
  const id = useId();
  const choices = CHOICES.filter((c) => c !== item.state && !(c === "approved" && item.restricted));
  const [decision, setDecision] = useState<ResourceState | null>(null);
  const [reason, setReason] = useState("");
  const [seen, setSeen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof d.errors | null>(null);

  async function decide(event: React.FormEvent) {
    event.preventDefault();
    if (!decision) return;
    const input = { id: item.id, from: item.state, decision, reason, seen };
    // The same check the server makes, made here first so a missing reason is caught at once.
    const read = readResourceDecision(input);
    if (!read.ok) {
      setProblem(read.problem);
      return;
    }
    setBusy(true);
    setProblem(null);
    let result: ResourceDecideResult;
    try {
      result = await deskResourceDecide(input);
    } catch {
      result = { ok: false, error: "unavailable" };
    }
    setBusy(false);
    if (result.ok) onSettled(item, `${d.done}, ${t.resources.states[decision]}`);
    else if (result.error === "stale") onSettled(item, d.errors.stale);
    else if (result.error === "signed_out") onSignedOut(true);
    else setProblem(result.error);
  }

  return (
    <form onSubmit={decide} className="mt-6 max-w-xl space-y-4 border-t border-line pt-5" noValidate>
      <fieldset>
        <legend className={label}>{d.legend}</legend>
        <div className="mt-1 space-y-1">
          {choices.map((c) => (
            <label key={c} className="flex min-h-11 items-center gap-3">
              <input type="radio" name={`${id}-decision`} value={c} checked={decision === c} onChange={() => setDecision(c)} className="size-5 accent-[var(--color-brand)]" />
              <span>{d.choices[c]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`${id}-reason`} className={label}>
          {d.reason}
          <span className="mt-0.5 block text-[0.86rem] font-normal text-ink-mute">{d.reasonHint}</span>
        </label>
        <textarea
          id={`${id}-reason`} rows={3} maxLength={REASON_MAX} className="field" value={reason} onChange={(e) => setReason(e.target.value)}
          aria-invalid={problem === "reason_required" || problem === "reason_long" || undefined}
        />
      </div>
      {decision === "approved" && (
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--color-brand)]" aria-describedby={`${id}-seen-hint`} />
          <span>
            {d.seen}
            <span id={`${id}-seen-hint`} className="mt-0.5 block text-[0.86rem] text-ink-mute">{d.seenHint}</span>
          </span>
        </label>
      )}
      {problem && <p role="alert" className={alertBox}>{d.errors[problem]}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy || !decision} aria-busy={busy}>
        {busy ? d.sending : d.submit}
      </button>
    </form>
  );
}
