"use server";

// The editor's desk: everything the desk asks of the server.
//
// Each function here can be called by anyone who can reach the site, so each one works out
// who is asking before it does anything, and checks what it was sent. None of them holds a
// privileged key: a request is made to the database as the signed-in person, and the
// database's own rules decide what they may read or change.

import { isLocale } from "@/i18n/config";
import { siteUrl } from "@/lib/meta";
import {
  QUEUE_PAGE, SUBMISSION_STATUSES, createThrottle, isSubmissionStatus, readCredentials, readDecision, readGoogleReturn,
  type SignInOptions, type SubmissionStatus,
} from "@/lib/desk/rules";
import { abandonGoogle, deskSession, finishGoogle, signIn, signInOptions, signOut, startGoogle } from "@/lib/desk/session";
import type { DecideResult, DeskStatus, DeskSubmission, GoogleStartResult, QueueResult, SignInState } from "@/lib/desk/types";
import { publicClient } from "@/lib/supabase";

/** Five wrong passwords for one address in fifteen minutes, and sixty across all addresses, then a pause. */
const WINDOW_MS = 15 * 60_000;
const perAddress = createThrottle(5, WINDOW_MS);
const siteWide = createThrottle(60, WINDOW_MS, 1);
const ALL = "*";

/** Who is signed in, for the desk's first screen. */
export async function deskStatus(): Promise<DeskStatus> {
  const session = await deskSession();
  return session.state === "signed_in" ? { state: "signed_in", user: session.user } : { state: session.state };
}

/** Signs a member of staff in. Every refusal gives the same answer, so the form says nothing about which accounts exist. */
export async function deskSignIn(_prev: SignInState, form: FormData): Promise<SignInState> {
  const credentials = readCredentials(form.get("email"), form.get("password"));
  if (!credentials) return { error: "invalid" };

  const now = Date.now();
  if (perAddress.blocked(credentials.email, now) || siteWide.blocked(ALL, now)) return { error: "busy" };

  const outcome = await signIn(credentials);
  if (outcome.result === "ok") {
    perAddress.clear(credentials.email);
    return { status: { state: "signed_in", user: outcome.user } };
  }
  if (outcome.result === "invalid") {
    perAddress.fail(credentials.email, now);
    siteWide.fail(ALL, now);
  }
  return { error: outcome.result === "expired" ? "unavailable" : outcome.result };
}

/** Which ways of signing in to offer, as the sign-in service reports them. Null when it could not be asked. */
export async function deskSignInOptions(): Promise<SignInOptions | null> {
  return signInOptions();
}

/**
 * Starts a Google sign-in from the desk in this language. The way back is always this site's own
 * desk, so nobody can use the button to send a sign-in somewhere else.
 */
export async function deskGoogleStart(locale: unknown): Promise<GoogleStartResult> {
  if (typeof locale !== "string" || !isLocale(locale)) return { ok: false, error: "unavailable" };
  try {
    return { ok: true, url: await startGoogle(`${siteUrl}/${locale}/desk`) };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

/**
 * Finishes a Google sign-in when the browser comes back to the desk. It is sent what the address
 * said, and reads it itself. A code that does not open a session counts towards the site-wide pause.
 */
export async function deskGoogleFinish(search: unknown): Promise<SignInState> {
  const back = typeof search === "string" && search.length <= 4096 ? readGoogleReturn(search) : null;
  if (!back) return { error: "google_expired" };
  if (back.kind !== "code") {
    await abandonGoogle();
    return { error: back.kind === "failed" ? "unavailable" : "google_refused" };
  }
  const now = Date.now();
  if (siteWide.blocked(ALL, now)) return { error: "busy" };
  const outcome = await finishGoogle(back.code);
  if (outcome.result === "ok") return { status: { state: "signed_in", user: outcome.user } };
  if (outcome.result === "invalid") {
    siteWide.fail(ALL, now);
    return { error: "google_refused" };
  }
  if (outcome.result === "expired") return { error: "google_expired" };
  return { error: outcome.result };
}

export async function deskSignOut(): Promise<DeskStatus> {
  await signOut();
  return { state: "signed_out" };
}

const COLUMNS =
  "id, reference, topic, status, subject, message, evidence_url, evidence_note, language_code, submitter_name, submitter_email, rights_confirmed, created_at, site_id, moderator_note, handled_by, handled_at";

interface Row {
  id: string;
  reference: string;
  topic: string | null;
  status: SubmissionStatus;
  subject: string | null;
  message: string;
  evidence_url: string | null;
  evidence_note: string | null;
  language_code: string;
  submitter_name: string | null;
  submitter_email: string | null;
  rights_confirmed: boolean;
  created_at: string;
  site_id: string | null;
  moderator_note: string | null;
  handled_by: string | null;
  handled_at: string | null;
}

/**
 * One list of the submissions queue, newest first, with how many wait in each list.
 * Reading it changes nothing.
 */
export async function deskQueue(status: unknown): Promise<QueueResult> {
  const session = await deskSession();
  if (session.state !== "signed_in") return { ok: false, error: session.state };
  if (!session.user.canModerate) return { ok: false, error: "forbidden" };
  const { db } = session;
  const shown: SubmissionStatus = isSubmissionStatus(status) ? status : "new";

  try {
    const [list, ...tallies] = await Promise.all([
      db.from("submissions").select(COLUMNS).eq("status", shown).order("created_at", { ascending: false }).limit(QUEUE_PAGE + 1),
      ...SUBMISSION_STATUSES.map((s) => db.from("submissions").select("id", { count: "exact", head: true }).eq("status", s)),
    ]);
    const failed = list.error ?? tallies.find((t) => t.error)?.error;
    if (failed) {
      console.error("desk: reading the queue failed:", failed.code, failed.message);
      return { ok: false, error: "unavailable" };
    }
    const rows = (list.data ?? []) as unknown as Row[];
    const page = rows.slice(0, QUEUE_PAGE);

    // The names of the records the senders chose, and of the colleagues who decided.
    const siteIds = [...new Set(page.map((r) => r.site_id).filter((v): v is string => !!v))];
    const staffIds = [...new Set(page.map((r) => r.handled_by).filter((v): v is string => !!v))];
    const [sites, open, staff] = await Promise.all([
      siteIds.length ? db.from("site_cards").select("id, slug, name_en, name_ml").in("id", siteIds) : null,
      // Asked as a reader would ask, to learn which of those records readers can open.
      siteIds.length ? publicClient().from("site_cards").select("id").in("id", siteIds) : null,
      staffIds.length ? db.from("profiles").select("id, display_name").in("id", staffIds) : null,
    ]);
    const siteById = new Map((sites?.data ?? []).map((s) => [s.id as string, s]));
    const openIds = new Set((open?.data ?? []).map((s) => s.id as string));
    const nameById = new Map((staff?.data ?? []).map((p) => [p.id as string, (p.display_name as string | null) ?? null]));

    const items: DeskSubmission[] = page.map((r) => {
      const site = r.site_id ? siteById.get(r.site_id) : undefined;
      return {
        id: r.id,
        reference: r.reference,
        topic: r.topic,
        status: r.status,
        subject: r.subject,
        message: r.message,
        evidenceUrl: r.evidence_url,
        evidenceNote: r.evidence_note,
        languageCode: r.language_code,
        senderName: r.submitter_name,
        senderEmail: r.submitter_email,
        rightsConfirmed: r.rights_confirmed === true,
        createdAt: r.created_at,
        site: r.site_id
          ? { nameEn: (site?.name_en as string | null) ?? null, nameMl: (site?.name_ml as string | null) ?? null, slug: (site?.slug as string | null) ?? null, isPublic: openIds.has(r.site_id) }
          : null,
        moderatorNote: r.moderator_note,
        handledByName: r.handled_by ? nameById.get(r.handled_by) ?? null : null,
        handledAt: r.handled_at,
      };
    });

    const counts = Object.fromEntries(SUBMISSION_STATUSES.map((s, i) => [s, tallies[i].count ?? 0])) as Record<SubmissionStatus, number>;
    return { ok: true, queue: { shown, counts, items, more: rows.length > QUEUE_PAGE } };
  } catch (e) {
    console.error("desk: reading the queue failed:", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "unavailable" };
  }
}

/**
 * Records a moderator's decision on one submission: its status and a note, and nothing
 * else. The database refuses any other column, stamps who decided and when, and writes the
 * change to its log. No temple record is touched and nothing is published.
 *
 * The change is made only if the submission still has the status the moderator was looking
 * at, so two people deciding at once cannot silently overwrite each other, and a press that
 * is repeated after a lost answer changes nothing the second time.
 */
export async function deskDecide(input: unknown): Promise<DecideResult> {
  const read = readDecision(input);
  if (!read.ok) return { ok: false, error: read.problem };
  const { id, from, status, note } = read.decision;

  const session = await deskSession();
  if (session.state !== "signed_in") return { ok: false, error: session.state };
  if (!session.user.canModerate) return { ok: false, error: "forbidden" };

  try {
    const { data, error } = await session.db.from("submissions").update({ status, moderator_note: note }).eq("id", id).eq("status", from).select("id");
    if (error) {
      console.error("desk: recording a decision failed:", error.code, error.message);
      return { ok: false, error: "unavailable" };
    }
    return data?.length ? { ok: true } : { ok: false, error: "stale" };
  } catch (e) {
    console.error("desk: recording a decision failed:", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "unavailable" };
  }
}
