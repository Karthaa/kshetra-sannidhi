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
  QUEUE_PAGE, RESOURCE_STATES, SUBMISSION_STATUSES, createThrottle, isResourceState, isSubmissionStatus, readClaimsSupport,
  readCredentials, readDecision, readGoogleReturn, readNewResource, readRecordQuery, readResourceDecision,
  type ClaimsSupport, type ResourceState, type SignInOptions, type SubmissionStatus,
} from "@/lib/desk/rules";
import { abandonGoogle, deskSession, finishGoogle, signIn, signInOptions, signOut, startGoogle } from "@/lib/desk/session";
import type {
  AddResourceResult, ClaimsSupportResult, DecideResult, RecordMatch, RecordSearchResult, DeskResource, DeskStatus, DeskSubmission, GoogleStartResult, QueueResult, ResourceDecideResult,
  ResourceDecisionEntry, ResourceQueueResult, ResourceSite, SignInState,
} from "@/lib/desk/types";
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

// ---------------------------------------------------------------------------
// Outside resources
// ---------------------------------------------------------------------------

const RESOURCE_COLUMNS =
  "id, kind, url, provider, provider_ref, title, title_language, creator_name, creator_url, publisher_name, publisher_type, published_on, published_precision, language_codes, duration_seconds, nature, topics, embed_allowed, licence, sensitivity, review_state, created_at";

interface ResourceRow {
  id: string;
  kind: string;
  url: string;
  provider: string;
  provider_ref: string | null;
  title: string;
  title_language: string | null;
  creator_name: string | null;
  creator_url: string | null;
  publisher_name: string | null;
  publisher_type: string;
  published_on: string | null;
  published_precision: "day" | "month" | "year" | null;
  language_codes: string[] | null;
  duration_seconds: number | null;
  nature: string;
  topics: string[] | null;
  embed_allowed: boolean | null;
  licence: string | null;
  sensitivity: "public" | "restricted";
  review_state: ResourceState;
  created_at: string;
}

/**
 * One list of outside resources, oldest first so the longest-waiting come first, with how
 * many are in each list. Every member of staff may read them. Reading changes nothing.
 */
export async function deskResources(state: unknown): Promise<ResourceQueueResult> {
  const session = await deskSession();
  if (session.state !== "signed_in") return { ok: false, error: session.state };
  const { db } = session;
  const shown: ResourceState = isResourceState(state) ? state : "pending";

  try {
    const [list, ...tallies] = await Promise.all([
      db.from("external_resources").select(RESOURCE_COLUMNS).eq("review_state", shown).order("created_at", { ascending: true }).order("id").limit(QUEUE_PAGE + 1),
      ...RESOURCE_STATES.map((s) => db.from("external_resources").select("id", { count: "exact", head: true }).eq("review_state", s)),
    ]);
    const failed = list.error ?? tallies.find((t) => t.error)?.error;
    if (failed) {
      console.error("desk: reading the resources failed:", failed.code, failed.message);
      return { ok: false, error: "unavailable" };
    }
    const rows = (list.data ?? []) as unknown as ResourceRow[];
    const page = rows.slice(0, QUEUE_PAGE);
    const ids = page.map((r) => r.id);

    const [links, notes, decisions] = ids.length
      ? await Promise.all([
          db.from("site_resources").select("resource_id, site_id, relevance, sort_order").in("resource_id", ids).order("sort_order"),
          db.from("resource_notes").select("resource_id, claims_to_check, claims_support, content_seen, rights_note, sensitivity_note, research_notes").in("resource_id", ids),
          db.from("resource_decisions").select("id, resource_id, decision, reason, seen_by_editor, decided_by, decided_at").in("resource_id", ids).order("id", { ascending: false }),
        ])
      : [null, null, null];
    const second = links?.error ?? notes?.error ?? decisions?.error;
    if (second) {
      console.error("desk: reading the resources failed:", second.code, second.message);
      return { ok: false, error: "unavailable" };
    }

    const siteIds = [...new Set((links?.data ?? []).map((l) => l.site_id as string))];
    const staffIds = [...new Set((decisions?.data ?? []).map((d) => d.decided_by as string))];
    const [sites, open, staff] = await Promise.all([
      siteIds.length ? db.from("site_cards").select("id, slug, name_en, name_ml").in("id", siteIds) : null,
      siteIds.length ? publicClient().from("site_cards").select("id").in("id", siteIds) : null,
      staffIds.length ? db.from("profiles").select("id, display_name").in("id", staffIds) : null,
    ]);
    const siteById = new Map((sites?.data ?? []).map((s) => [s.id as string, s]));
    const openIds = new Set((open?.data ?? []).map((s) => s.id as string));
    const nameById = new Map((staff?.data ?? []).map((p) => [p.id as string, (p.display_name as string | null) ?? null]));

    const linksBy = new Map<string, ResourceSite[]>();
    for (const l of links?.data ?? []) {
      const site = siteById.get(l.site_id as string);
      const entry: ResourceSite = {
        nameEn: (site?.name_en as string | null) ?? null,
        nameMl: (site?.name_ml as string | null) ?? null,
        slug: (site?.slug as string | null) ?? null,
        isPublic: openIds.has(l.site_id as string),
        relevance: l.relevance === "covers_in_part" ? "covers_in_part" : "main_subject",
      };
      linksBy.set(l.resource_id as string, [...(linksBy.get(l.resource_id as string) ?? []), entry]);
    }
    const notesBy = new Map((notes?.data ?? []).map((n) => [n.resource_id as string, n]));
    const decisionsBy = new Map<string, ResourceDecisionEntry[]>();
    for (const d of decisions?.data ?? []) {
      const entry: ResourceDecisionEntry = {
        decision: d.decision as ResourceState,
        reason: d.reason as string,
        seenByEditor: d.seen_by_editor === true,
        decidedByName: nameById.get(d.decided_by as string) ?? null,
        decidedAt: d.decided_at as string,
      };
      decisionsBy.set(d.resource_id as string, [...(decisionsBy.get(d.resource_id as string) ?? []), entry]);
    }

    const items: DeskResource[] = page.map((r) => {
      const n = notesBy.get(r.id);
      return {
        id: r.id,
        kind: r.kind,
        url: r.url,
        provider: r.provider,
        providerRef: r.provider_ref,
        title: r.title,
        titleLanguage: r.title_language,
        creatorName: r.creator_name,
        creatorUrl: r.creator_url,
        publisherName: r.publisher_name,
        publisherType: r.publisher_type,
        publishedOn: r.published_on,
        publishedPrecision: r.published_precision,
        languageCodes: r.language_codes ?? [],
        durationSeconds: r.duration_seconds,
        nature: r.nature,
        topics: r.topics ?? [],
        embedAllowed: r.embed_allowed,
        licence: r.licence,
        restricted: r.sensitivity === "restricted",
        state: r.review_state,
        createdAt: r.created_at,
        sites: linksBy.get(r.id) ?? [],
        notes: n
          ? {
              claimsToCheck: (n.claims_to_check as string | null) ?? null,
              claimsSupport: n.claims_support as ClaimsSupport,
              contentSeen: n.content_seen as string,
              rightsNote: (n.rights_note as string | null) ?? null,
              sensitivityNote: (n.sensitivity_note as string | null) ?? null,
              researchNotes: (n.research_notes as string | null) ?? null,
            }
          : null,
        decisions: decisionsBy.get(r.id) ?? [],
      };
    });

    const counts = Object.fromEntries(RESOURCE_STATES.map((s, i) => [s, tallies[i].count ?? 0])) as Record<ResourceState, number>;
    return { ok: true, queue: { shown, counts, items, more: rows.length > QUEUE_PAGE } };
  } catch (e) {
    console.error("desk: reading the resources failed:", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "unavailable" };
  }
}

/**
 * Records an editor's decision on an outside resource, with its reason. The decision is a new
 * row in the resource's history, which nobody can edit or delete; the database then sets the
 * resource's state from it and checks that the person is an editor. An approval also needs the
 * editor's word that they saw the resource themselves, a named creator or publisher, and a
 * resource that is not restricted.
 *
 * The decision is recorded only if the resource is still in the list the editor was looking at.
 */
export async function deskResourceDecide(input: unknown): Promise<ResourceDecideResult> {
  const read = readResourceDecision(input);
  if (!read.ok) return { ok: false, error: read.problem };
  const { id, from, decision, reason, seen } = read.decision;

  const session = await deskSession();
  if (session.state !== "signed_in") return { ok: false, error: session.state };
  if (!session.user.canDecideResources) return { ok: false, error: "forbidden" };
  const { db } = session;

  try {
    const { data: now, error: readError } = await db.from("external_resources").select("review_state, sensitivity, creator_name, publisher_name").eq("id", id).maybeSingle();
    if (readError) {
      console.error("desk: reading a resource failed:", readError.code, readError.message);
      return { ok: false, error: "unavailable" };
    }
    if (!now || now.review_state !== from) return { ok: false, error: "stale" };
    if (decision === "approved") {
      if (now.sensitivity === "restricted") return { ok: false, error: "restricted" };
      const credit = [now.creator_name, now.publisher_name].some((v) => typeof v === "string" && v.trim());
      if (!credit) return { ok: false, error: "needs_credit" };
    }
    const { error } = await db.from("resource_decisions").insert({ resource_id: id, decision, reason, seen_by_editor: seen });
    if (error) {
      console.error("desk: recording a resource decision failed:", error.code, error.message);
      if (error.code === "42501") return { ok: false, error: "forbidden" };
      return { ok: false, error: "unavailable" };
    }
    return { ok: true };
  } catch (e) {
    console.error("desk: recording a resource decision failed:", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "unavailable" };
  }
}

/**
 * Records whether a resource's claims have support from independent sources. This is a
 * researcher's working note, never shown to readers and never evidence for a statement. A
 * researcher may change it until the resource is approved; after that, only an editor.
 */
export async function deskResourceSupport(input: unknown): Promise<ClaimsSupportResult> {
  const read = readClaimsSupport(input);
  if (!read) return { ok: false, error: "invalid" };

  const session = await deskSession();
  if (session.state !== "signed_in") return { ok: false, error: session.state };
  const { db } = session;

  try {
    const { data, error } = await db.from("resource_notes").update({ claims_support: read.support }).eq("resource_id", read.id).select("resource_id");
    if (error) {
      console.error("desk: recording claims support failed:", error.code, error.message);
      return { ok: false, error: error.code === "42501" ? "forbidden" : "unavailable" };
    }
    if (data?.length) return { ok: true };
    // No notes yet for this resource: start them. The database refuses if this person may not edit it.
    const { error: insertError } = await db.from("resource_notes").insert({ resource_id: read.id, claims_support: read.support });
    if (insertError) {
      console.error("desk: recording claims support failed:", insertError.code, insertError.message);
      // A duplicate means someone else started the notes at the same moment; a refusal means this person may not edit it.
      // A missing resource means it was removed meanwhile.
      if (insertError.code === "23505" || insertError.code === "23503") return { ok: false, error: "stale" };
      return { ok: false, error: insertError.code === "42501" ? "forbidden" : "unavailable" };
    }
    return { ok: true };
  } catch (e) {
    console.error("desk: recording claims support failed:", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "unavailable" };
  }
}

/**
 * Records to link a new resource to, looked up by name. Staff see every record, including the
 * ones readers cannot open yet, and each match says which it is.
 */
export async function deskRecordSearch(query: unknown): Promise<RecordSearchResult> {
  const session = await deskSession();
  if (session.state !== "signed_in") return { ok: false, error: session.state };
  const q = readRecordQuery(query);
  if (!q) return { ok: true, matches: [] };
  try {
    const like = `%${q}%`;
    const [mine, open] = await Promise.all([
      session.db.from("site_cards").select("id, slug, name_en, name_ml, district_name_en").or(`name_en.ilike.${like},name_ml.ilike.${like},slug.ilike.${like}`).order("name_en").limit(20),
      publicClient().from("site_cards").select("id").or(`name_en.ilike.${like},name_ml.ilike.${like},slug.ilike.${like}`).limit(50),
    ]);
    if (mine.error) {
      console.error("desk: looking up records failed:", mine.error.code, mine.error.message);
      return { ok: false, error: "unavailable" };
    }
    const openIds = new Set((open.data ?? []).map((r) => r.id as string));
    const matches: RecordMatch[] = (mine.data ?? []).map((r) => ({
      id: r.id as string,
      nameEn: (r.name_en as string | null) ?? null,
      nameMl: (r.name_ml as string | null) ?? null,
      district: (r.district_name_en as string | null) ?? null,
      isPublic: openIds.has(r.id as string),
    }));
    return { ok: true, matches };
  } catch (e) {
    console.error("desk: looking up records failed:", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "unavailable" };
  }
}

/**
 * Adds an outside resource, waiting for an editor, with its links to records and the
 * researcher's notes. It always starts in the queue: nobody can add a resource as approved.
 *
 * The three parts are written one after another. If a later part fails, the resource is
 * already in the queue, and the answer says exactly which part is missing so it can be added
 * in the review, never silently.
 */
export async function deskResourceAdd(input: unknown): Promise<AddResourceResult> {
  const read = readNewResource(input);
  if (!read.ok) return { ok: false, error: read.problem };
  const r = read.resource;

  const session = await deskSession();
  if (session.state !== "signed_in") return { ok: false, error: session.state };
  const { db } = session;

  try {
    const { data, error } = await db
      .from("external_resources")
      .insert({
        kind: r.kind, url: r.url, provider: r.provider, provider_ref: r.providerRef, title: r.title, title_language: r.titleLanguage,
        creator_name: r.creatorName, creator_url: r.creatorUrl, publisher_name: r.publisherName, publisher_type: r.publisherType,
        published_on: r.published?.on ?? null, published_precision: r.published?.precision ?? null, language_codes: r.languageCodes,
        duration_seconds: r.durationSeconds, nature: r.nature, topics: r.topics, embed_allowed: r.embedAllowed, licence: r.licence,
        sensitivity: r.restricted ? "restricted" : "public", origin: "human_research",
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error("desk: adding a resource failed:", error?.code, error?.message);
      if (error?.code === "23505") return { ok: false, error: "duplicate" };
      if (error?.code === "42501") return { ok: false, error: "forbidden" };
      return { ok: false, error: "unavailable" };
    }
    const id = data.id as string;

    const links = await db.from("site_resources").insert(r.sites.map((s, i) => ({ site_id: s.id, resource_id: id, relevance: s.relevance, sort_order: 100 + i })));
    if (links.error) {
      console.error("desk: linking a new resource failed:", links.error.code, links.error.message);
      return { ok: true, id, missing: "links" };
    }
    const notes = await db.from("resource_notes").insert({
      resource_id: id, claims_to_check: r.claimsToCheck, content_seen: r.contentSeen, rights_note: r.rightsNote,
      sensitivity_note: r.sensitivityNote, research_notes: r.researchNotes,
    });
    if (notes.error) {
      console.error("desk: saving a new resource's notes failed:", notes.error.code, notes.error.message);
      return { ok: true, id, missing: "notes" };
    }
    return { ok: true, id, missing: null };
  } catch (e) {
    console.error("desk: adding a resource failed:", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "unavailable" };
  }
}
