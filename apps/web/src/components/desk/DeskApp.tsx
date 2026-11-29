"use client";

import { ExternalLink, LogOut, RefreshCw } from "lucide-react";
import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { deskDecide, deskGoogleFinish, deskGoogleStart, deskQueue, deskSignIn, deskSignInOptions, deskSignOut, deskStatus } from "@/app/[lang]/desk/actions";
import type { Locale } from "@/i18n/config";
import type { DeskStrings } from "@/i18n/desk";
import { NOTE_MAX, SUBMISSION_STATUSES, readDecision, readGoogleReturn, type SignInOptions, type SubmissionStatus } from "@/lib/desk/rules";
import type { DecideResult, DeskQueue, DeskStatus, DeskSubmission, DeskUser, QueueResult, SignInError, SignInState } from "@/lib/desk/types";
import { safeHttpUrl, siteName } from "@/lib/format";

// The editor's desk in the browser. The page it sits on is the same for everyone and holds
// nothing private: who is signed in, and everything they may see, is asked of the server
// after the page has loaded, and the server asks the database as that person.

interface Common {
  locale: Locale;
  t: DeskStrings;
  /** The guided paths of the contribution form, by key, in this language. */
  topics: Record<string, string>;
}

const label = "mb-1.5 block text-[0.94rem] font-semibold text-ink";
const alertBox = "rounded-[var(--radius-control)] bg-st-disputed-bg px-4 py-3 text-[0.96rem] font-semibold text-st-disputed";
const noteBox = "rounded-[var(--radius-control)] bg-brand-soft px-4 py-3 text-[0.96rem] text-ink";

// A Google sign-in comes back to the desk once, with a one-time code in the address. The code is
// taken out of the address at once, so it is not kept in the history or shared by accident, and it
// is sent to the server once, even when React opens the desk twice while developing.
let pendingGoogle: Promise<SignInState> | null = null;

function googleAnswer(): Promise<SignInState> | null {
  const search = window.location.search;
  if (readGoogleReturn(search)) {
    window.history.replaceState(window.history.state, "", window.location.pathname);
    const answer = deskGoogleFinish(search).catch((): SignInState => ({ error: "unavailable" }));
    pendingGoogle = answer;
    answer.finally(() => {
      if (pendingGoogle === answer) pendingGoogle = null;
    });
  }
  return pendingGoogle;
}

export function DeskApp({ locale, t, topics }: Common) {
  // Null until the server has said whether anyone is signed in.
  const [status, setStatus] = useState<DeskStatus | null>(null);
  // True when a session ended while someone was working, so the form can say why it is back.
  const [ended, setEnded] = useState(false);
  // Why the last Google sign-in did not open the desk.
  const [refused, setRefused] = useState<SignInError | null>(null);

  // Asked once when the page opens, and again when someone presses "Try again".
  const ask = useCallback(() => {
    deskStatus().then(setStatus, () => setStatus({ state: "unavailable" }));
  }, []);

  useEffect(() => {
    const google = googleAnswer();
    if (google) {
      google.then((next) => {
        if (next.status) {
          setStatus(next.status);
        } else {
          setRefused(next.error ?? "unavailable");
          setStatus({ state: "signed_out" });
        }
      });
      return;
    }
    deskStatus().then(setStatus, () => setStatus({ state: "unavailable" }));
  }, []);

  const signedIn = useCallback((next: DeskStatus) => {
    setEnded(false);
    setRefused(null);
    setStatus(next);
  }, []);
  const signedOut = useCallback((sessionEnded: boolean) => {
    setEnded(sessionEnded);
    setStatus({ state: "signed_out" });
  }, []);

  if (status === null) {
    return <p role="status" className="skeleton rounded-[var(--radius-card)] px-4 py-6 text-ink-soft">{t.checking}</p>;
  }
  if (status.state === "unavailable") {
    return (
      <div className="measure">
        <h2 className="h-section">{t.unavailableTitle}</h2>
        <p className="mt-2 text-ink-soft">{t.unavailableBody}</p>
        <button
          type="button"
          className="btn btn-secondary mt-5"
          onClick={() => {
            setStatus(null);
            ask();
          }}
        >
          <RefreshCw size={17} aria-hidden="true" />
          {t.retry}
        </button>
      </div>
    );
  }
  if (status.state === "signed_out") return <SignIn locale={locale} t={t} notice={ended ? t.signIn.ended : null} refused={refused} onDone={signedIn} />;
  return <Desk locale={locale} t={t} topics={topics} user={status.user} onSignedOut={signedOut} />;
}

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

/**
 * The ways of signing in that the sign-in service offers, and nothing else: a Google button, the
 * address and password form, or both. Which ones are on is set in the sign-in service, not here.
 */
function SignIn({ locale, t, notice, refused, onDone }: { locale: Locale; t: DeskStrings; notice: string | null; refused: SignInError | null; onDone: (status: DeskStatus) => void }) {
  // Undefined while asking; null when the sign-in service could not be asked.
  const [options, setOptions] = useState<SignInOptions | null | undefined>(undefined);
  const [leaving, setLeaving] = useState(false);
  const [googleError, setGoogleError] = useState<SignInError | null>(null);
  // The address is kept as typed after a refusal. The password field is emptied every time.
  const [email, setEmail] = useState("");
  const [state, action, pending] = useActionState(async (previous: SignInState, form: FormData): Promise<SignInState> => {
    setGoogleError(null);
    try {
      const next = await deskSignIn(previous, form);
      if (next.status?.state === "signed_in") onDone(next.status);
      return next;
    } catch {
      return { error: "unavailable" };
    }
  }, {});

  const load = useCallback(() => {
    deskSignInOptions().then(setOptions, () => setOptions(null));
  }, []);
  useEffect(() => {
    deskSignInOptions().then(setOptions, () => setOptions(null));
  }, []);

  async function google() {
    setLeaving(true);
    setGoogleError(null);
    try {
      const start = await deskGoogleStart(locale);
      if (start.ok) {
        window.location.assign(start.url);
        return;
      }
    } catch {
      // Said below.
    }
    setLeaving(false);
    setGoogleError("unavailable");
  }

  const shown = state.error ?? googleError ?? refused;
  const error = shown ? t.signIn.errors[shown] : null;

  return (
    <section className="max-w-md space-y-5" aria-labelledby="desk-sign-in">
      <h2 id="desk-sign-in" className="h-section">{t.signIn.title}</h2>
      {notice && !error && <p role="status" className={noteBox}>{notice}</p>}
      {error && <p role="alert" className={alertBox}>{error}</p>}
      {options === undefined && <p role="status" className="skeleton rounded-[var(--radius-card)] px-4 py-4 text-ink-soft">{t.signIn.loading}</p>}
      {options === null && (
        <div className="space-y-3">
          <p className="text-ink-soft">{t.signIn.errors.unavailable}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setOptions(undefined);
              load();
            }}
          >
            <RefreshCw size={17} aria-hidden="true" />
            {t.retry}
          </button>
        </div>
      )}
      {options?.google && (
        <button type="button" className="btn btn-primary w-full justify-center" onClick={google} disabled={leaving} aria-busy={leaving}>
          {leaving ? t.signIn.googleSending : t.signIn.google}
        </button>
      )}
      {options?.google && options.password && <p className="text-center text-[0.94rem] text-ink-mute">{t.signIn.or}</p>}
      {options?.password && (
        <form action={action} className="space-y-5" aria-label={t.signIn.passwordForm}>
          <div>
            <label htmlFor="desk-email" className={label}>{t.signIn.email}</label>
            <input
              id="desk-email" name="email" type="email" required maxLength={254} autoComplete="username" autoCapitalize="none" spellCheck={false}
              className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={state.error === "invalid" || undefined}
            />
          </div>
          <div>
            <label htmlFor="desk-password" className={label}>{t.signIn.password}</label>
            <input id="desk-password" name="password" type="password" required maxLength={1024} autoComplete="current-password" className="field" aria-invalid={state.error === "invalid" || undefined} />
          </div>
          <button type="submit" className={`btn ${options.google ? "btn-secondary" : "btn-primary"}`} disabled={pending} aria-busy={pending}>
            {pending ? t.signIn.sending : t.signIn.submit}
          </button>
        </form>
      )}
      {options && !options.google && !options.password && <p className="text-ink-soft">{t.signIn.none}</p>}
      <p className="text-[0.9rem] text-ink-mute">{t.signIn.help}</p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Signed in
// ---------------------------------------------------------------------------

function Desk({ locale, t, topics, user, onSignedOut }: Common & { user: DeskUser; onSignedOut: (sessionEnded: boolean) => void }) {
  const [leaving, setLeaving] = useState(false);
  const [stuck, setStuck] = useState(false);

  async function leave() {
    setLeaving(true);
    setStuck(false);
    try {
      await deskSignOut();
      onSignedOut(false);
    } catch {
      // The request never reached the server, so the session is still open. Say so.
      setLeaving(false);
      setStuck(true);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line pb-5">
        <p className="text-ink-soft">
          {t.session.signedInAs} <strong className="font-semibold text-ink">{user.name ?? t.session.noName}</strong>
          <span className="ml-2 inline-flex rounded-md bg-sunken px-2 py-0.5 text-[0.82rem] font-semibold leading-6 text-ink-soft">{t.roles[user.role]}</span>
        </p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={leave} disabled={leaving} aria-busy={leaving}>
          <LogOut size={16} aria-hidden="true" />
          {leaving ? t.session.signingOut : t.session.signOut}
        </button>
      </div>
      {stuck && <p role="alert" className={`${alertBox} mt-5`}>{t.session.signOutFailed}</p>}
      <section aria-labelledby="desk-queue" className="mt-8">
        <h2 id="desk-queue" className="h-section">{t.queue.title}</h2>
        {user.canModerate ? <Queue locale={locale} t={t} topics={topics} onSignedOut={onSignedOut} /> : <p className="measure mt-3 text-ink-soft">{t.queue.noAccess}</p>}
      </section>
    </div>
  );
}

type Outcome = { kind: "recorded"; status: SubmissionStatus } | { kind: "stale" };

function Queue({ locale, t, topics, onSignedOut }: Common & { onSignedOut: (sessionEnded: boolean) => void }) {
  const [queue, setQueue] = useState<DeskQueue | null>(null);
  const [shown, setShown] = useState<SubmissionStatus>("new");
  const [phase, setPhase] = useState<"loading" | "ready" | "failed" | "forbidden">("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const noticeLine = useRef<HTMLParagraphElement>(null);
  // Each request has a number, so an answer that arrives after a newer request is dropped.
  const latest = useRef(0);

  const take = useCallback(
    (mine: number, result: QueueResult) => {
      if (mine !== latest.current) return;
      if (result.ok) {
        setQueue(result.queue);
        setShown(result.queue.shown);
        setPhase("ready");
      } else if (result.error === "signed_out") onSignedOut(true);
      else setPhase(result.error === "forbidden" ? "forbidden" : "failed");
    },
    [onSignedOut],
  );

  const fetchList = useCallback(
    (status: SubmissionStatus): Promise<void> => {
      const mine = ++latest.current;
      return deskQueue(status).then(
        (result) => take(mine, result),
        () => take(mine, { ok: false, error: "unavailable" }),
      );
    },
    [take],
  );

  // The list of new submissions is read when the desk opens.
  useEffect(() => {
    const mine = ++latest.current;
    deskQueue("new").then(
      (result) => take(mine, result),
      () => take(mine, { ok: false, error: "unavailable" }),
    );
  }, [take]);

  function show(status: SubmissionStatus) {
    setNotice(null);
    setShown(status);
    setPhase("loading");
    void fetchList(status);
  }

  // After a decision the submission leaves the list it was in, so the list is read again
  // and the line that says what happened takes the keyboard focus.
  async function settled(item: DeskSubmission, outcome: Outcome) {
    setPhase("loading");
    await fetchList(shown);
    setNotice(outcome.kind === "stale" ? t.decision.errors.stale : `${t.decision.done}: ${item.reference}, ${t.queue.statuses[outcome.status]}`);
    noticeLine.current?.focus();
  }

  return (
    <div>
      <p className="measure mt-3 text-ink-soft">{t.queue.standing}</p>

      <div role="group" aria-label={t.queue.listsLabel} className="mt-6 flex flex-wrap gap-2">
        {SUBMISSION_STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={shown === s} onClick={() => show(s)} className={`btn btn-sm ${shown === s ? "btn-primary" : "btn-secondary"}`}>
            {t.queue.statuses[s]}
            {/* The space is for screen readers and for copied text; the gap between the two is drawn by the button. */}
            {queue && <>{" "}<span className="tabular font-normal" lang="en">{queue.counts[s]}</span></>}
          </button>
        ))}
      </div>

      <p ref={noticeLine} tabIndex={-1} role="status" className={notice ? `${noteBox} mt-5 focus:outline-none` : "sr-only"}>
        {notice}
      </p>

      {phase === "loading" && <p role="status" className="skeleton mt-6 rounded-[var(--radius-card)] px-4 py-6 text-ink-soft">{t.queue.loading}</p>}
      {phase === "forbidden" && <p className="measure mt-6 text-ink-soft">{t.queue.noAccess}</p>}
      {phase === "failed" && (
        <div className="mt-6">
          <p role="alert" className={alertBox}>{t.queue.loadFailed}</p>
          <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => show(shown)}>
            <RefreshCw size={16} aria-hidden="true" />
            {t.queue.reload}
          </button>
        </div>
      )}
      {phase === "ready" && queue && (
        <>
          {queue.items.length === 0 ? (
            <p className="mt-6 rounded-[var(--radius-card)] border border-dashed border-line-strong px-5 py-8 text-ink-soft">{t.queue.empty}</p>
          ) : (
            <ul className="mt-6 border-b border-line">
              {queue.items.map((item) => (
                <li key={`${item.id}:${item.status}:${item.handledAt ?? ""}`} className="border-t border-line py-6">
                  <Submission item={item} locale={locale} t={t} topics={topics} onSettled={settled} onSignedOut={onSignedOut} />
                </li>
              ))}
            </ul>
          )}
          {queue.more && <p className="mt-4 text-[0.9rem] text-ink-mute">{t.queue.more}</p>}
        </>
      )}
    </div>
  );
}

function when(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata", timeZoneName: "short",
  }).format(d);
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="text-[0.9rem] font-semibold text-ink-mute">{name}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  );
}

function Submission({
  item, locale, t, topics, onSettled, onSignedOut,
}: Common & { item: DeskSubmission; onSettled: (item: DeskSubmission, outcome: Outcome) => void; onSignedOut: (sessionEnded: boolean) => void }) {
  const id = useId();
  const [status, setStatus] = useState<SubmissionStatus>(item.status);
  const [note, setNote] = useState(item.moderatorNote ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof DeskStrings["decision"]["errors"] | null>(null);

  const kind = (item.topic && topics[item.topic]) || t.queue.kindOther;
  const evidence = safeHttpUrl(item.evidenceUrl);
  const about = item.site ? siteName({ name_en: item.site.nameEn, name_ml: item.site.nameMl }, locale) : null;
  const changed = status !== item.status || note.trim() !== (item.moderatorNote ?? "");

  async function decide(event: React.FormEvent) {
    event.preventDefault();
    const input = { id: item.id, from: item.status, status, note };
    // The same check the server makes, made here first so a missing reason is caught at once.
    const read = readDecision(input);
    if (!read.ok) {
      setProblem(read.problem);
      return;
    }
    setBusy(true);
    setProblem(null);
    let result: DecideResult;
    try {
      result = await deskDecide(input);
    } catch {
      result = { ok: false, error: "unavailable" };
    }
    setBusy(false);
    if (result.ok) onSettled(item, { kind: "recorded", status });
    else if (result.error === "stale") onSettled(item, { kind: "stale" });
    else if (result.error === "signed_out") onSignedOut(true);
    else setProblem(result.error);
  }

  return (
    <article aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 id={`${id}-title`} className="h-sub">{kind}</h3>
        <p className="select-all font-mono text-[0.95rem] text-ink-soft" lang="en">{item.reference}</p>
      </div>
      <p className="mt-1 text-[0.92rem] text-ink-mute">
        {t.queue.received}: {when(item.createdAt, locale)}
      </p>

      <details className="group mt-3">
        <summary className="inline-flex min-h-11 items-center font-semibold text-brand underline decoration-line-strong underline-offset-4">
          {t.queue.read}
          <span className="sr-only">: {item.reference}</span>
        </summary>

        <dl className="mt-3 border-y border-line py-2">
          <Fact name={t.queue.about}>
            {!item.site ? (
              t.queue.aboutNone
            ) : about?.text ? (
              item.site.isPublic && item.site.slug ? (
                <a href={`/${locale}/temples/${item.site.slug}`} className="link-quiet" lang={about.lang}>{about.text}</a>
              ) : (
                <>
                  <span lang={about.lang}>{about.text}</span> <span className="text-ink-mute">({t.queue.aboutHidden})</span>
                </>
              )
            ) : (
              t.queue.aboutHidden
            )}
          </Fact>
          {item.subject && <Fact name={t.queue.subject}><span lang={item.languageCode}>{item.subject}</span></Fact>}
          <Fact name={t.queue.writtenIn}>{item.languageCode === "ml" ? "മലയാളം" : "English"}</Fact>
          <Fact name={t.queue.message}>
            <span className="block whitespace-pre-wrap" lang={item.languageCode}>{item.message}</span>
          </Fact>
          {item.evidenceUrl && (
            <Fact name={t.queue.evidenceUrl}>
              {evidence ? (
                <a href={evidence} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="link-quiet break-all">
                  {item.evidenceUrl}
                  <ExternalLink size={14} aria-hidden="true" className="ml-1 inline align-[-2px]" />
                  <span className="sr-only"> ({t.queue.newTab})</span>
                </a>
              ) : (
                <span className="break-all">{item.evidenceUrl}</span>
              )}
              <span className="mt-0.5 block text-[0.88rem] text-ink-mute">{t.queue.evidenceCaution}</span>
            </Fact>
          )}
          {item.evidenceNote && <Fact name={t.queue.evidenceNote}><span className="block whitespace-pre-wrap" lang={item.languageCode}>{item.evidenceNote}</span></Fact>}
          <Fact name={t.queue.sender}>
            {item.senderName || item.senderEmail ? (
              <>
                {item.senderName && <span className="block">{item.senderName}</span>}
                {item.senderEmail && <span className="block select-all break-all" lang="en">{item.senderEmail}</span>}
                <span className="mt-0.5 block text-[0.88rem] text-ink-mute">{t.queue.senderPrivacy}</span>
              </>
            ) : (
              t.queue.senderNone
            )}
            {item.rightsConfirmed && <span className="mt-1 block text-[0.92rem] text-ink-soft">{t.queue.rights}</span>}
          </Fact>
          {item.handledAt && (
            <Fact name={t.queue.lastDecision}>
              {t.queue.statuses[item.status]}, {when(item.handledAt, locale)}
              {item.handledByName && <>, {t.queue.by} {item.handledByName}</>}
            </Fact>
          )}
        </dl>

        <form onSubmit={decide} className="mt-5 max-w-xl space-y-4" noValidate>
          <div>
            <label htmlFor={`${id}-status`} className={label}>{t.decision.legend}</label>
            <select id={`${id}-status`} className="field" value={status} onChange={(e) => setStatus(e.target.value as SubmissionStatus)} aria-describedby={`${id}-help`}>
              {SUBMISSION_STATUSES.map((s) => (
                <option key={s} value={s}>{t.queue.statuses[s]}</option>
              ))}
            </select>
            <p id={`${id}-help`} className="mt-1.5 text-[0.9rem] text-ink-mute">{t.queue.statusHelp[status]}</p>
          </div>
          <div>
            <label htmlFor={`${id}-note`} className={label}>
              {t.decision.note}
              <span className="mt-0.5 block text-[0.86rem] font-normal text-ink-mute">{t.decision.noteHint}</span>
            </label>
            <textarea
              id={`${id}-note`} rows={3} maxLength={NOTE_MAX} className="field" value={note} onChange={(e) => setNote(e.target.value)}
              aria-invalid={problem === "note_required" || problem === "note_long" || undefined}
            />
          </div>
          {problem && <p role="alert" className={alertBox}>{t.decision.errors[problem]}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy || !changed} aria-busy={busy}>
            {busy ? t.decision.sending : t.decision.submit}
          </button>
        </form>
      </details>
    </article>
  );
}
