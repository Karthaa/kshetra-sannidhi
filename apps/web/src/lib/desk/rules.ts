// The editor's desk: the rules that do not depend on a request. Who may do what, what a
// decision must contain, how long a session lasts and how sign-in attempts are slowed.
// Plain functions, so they are tested without a database or a browser.
//
// None of this grants anything. The database decides what a signed-in person may read or
// change; these rules only keep the desk from asking for what would be refused, and keep
// malformed input away from the database.

/** The states a public submission moves through. The database knows the same five names. */
export const SUBMISSION_STATUSES = ["new", "triaged", "accepted", "rejected", "spam"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export function isSubmissionStatus(value: unknown): value is SubmissionStatus {
  return typeof value === "string" && (SUBMISSION_STATUSES as readonly string[]).includes(value);
}

/** Staff roles, lowest first. A role includes everything the roles before it may do. */
export const STAFF_ROLES = ["contributor", "researcher", "reviewer", "editor", "admin"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

export function roleAtLeast(role: StaffRole, least: StaffRole): boolean {
  return STAFF_ROLES.indexOf(role) >= STAFF_ROLES.indexOf(least);
}

/** The desk opens for researchers and above. An account without a staff role is turned away. */
export const DESK_ROLE: StaffRole = "researcher";
/** Reading the submissions and deciding on them needs a reviewer. The database draws the same line. */
export const MODERATOR_ROLE: StaffRole = "reviewer";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Longest note a moderator may leave. The database has the same limit. */
export const NOTE_MAX = 2000;
/** How many submissions one view of the queue shows. */
export const QUEUE_PAGE = 50;

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

export interface Credentials {
  email: string;
  password: string;
}

/**
 * The shape of what was typed, and nothing about whether it is right. The address is
 * lower-cased; the password is passed on exactly as typed, spaces included.
 */
export function readCredentials(email: unknown, password: unknown): Credentials | null {
  if (typeof email !== "string" || typeof password !== "string") return null;
  const address = email.trim().toLowerCase();
  if (address.length > 254 || !EMAIL.test(address)) return null;
  if (password.length < 1 || password.length > 1024) return null;
  return { email: address, password };
}

/** Counts recent failures for a key, such as an email address, and says when to stop trying. */
export interface Throttle {
  blocked(key: string, now: number): boolean;
  fail(key: string, now: number): void;
  clear(key: string): void;
}

/**
 * At most `limit` failures for one key inside `windowMs`. It lives in the memory of one
 * server, so a restart forgets it and two servers do not share it: it slows guessing and
 * is not a substitute for the sign-in service's own limits.
 */
export function createThrottle(limit: number, windowMs: number, maxKeys = 2000): Throttle {
  const failures = new Map<string, number[]>();
  const recent = (key: string, now: number) => (failures.get(key) ?? []).filter((t) => now - t < windowMs);
  return {
    blocked: (key, now) => recent(key, now).length >= limit,
    fail(key, now) {
      const times = [...recent(key, now), now];
      failures.delete(key); // so the newest key is always last
      failures.set(key, times);
      // Many different addresses must not be able to fill the server's memory.
      while (failures.size > maxKeys) failures.delete(failures.keys().next().value as string);
    },
    clear: (key) => void failures.delete(key),
  };
}

// ---------------------------------------------------------------------------
// The session
// ---------------------------------------------------------------------------

export const ACCESS_COOKIE = "ks_desk_at";
export const REFRESH_COOKIE = "ks_desk_rt";
/** A member of staff signs in again after this long, however active they were. */
export const SESSION_HOURS = 12;

/** Kept from scripts, sent only on requests that start on this site, and only over HTTPS where the site has it. */
export function cookieOptions(secure: boolean, maxAgeSeconds: number) {
  return { httpOnly: true, sameSite: "strict" as const, secure, path: "/", maxAge: Math.max(0, Math.floor(maxAgeSeconds)) };
}

// ---------------------------------------------------------------------------
// Signing in with Google
// ---------------------------------------------------------------------------
//
// The desk never sees a Google password. The browser goes to the sign-in service, which sends it
// to Google and back to the desk with a one-time code. The code opens a session only together with
// a secret kept in a cookie by the browser that started, so a code that was stolen, or sent by
// another site, is useless (the "PKCE" method).

export const PKCE_COOKIE = "ks_desk_pkce";
/** How long a Google sign-in may take, from pressing the button to coming back. */
export const PKCE_MINUTES = 10;

/**
 * The secret's cookie. Unlike the session cookies it has to come back on the visit from Google, which
 * starts on another site, so it is "Lax": sent when the browser opens a page here, never with a
 * request another site makes in the background.
 */
export function pkceCookieOptions(secure: boolean, maxAgeSeconds: number) {
  return { ...cookieOptions(secure, maxAgeSeconds), sameSite: "lax" as const };
}

/** Which ways of signing in the sign-in service offers. */
export interface SignInOptions {
  google: boolean;
  password: boolean;
}

/** Reads the sign-in service's public settings. Anything it does not plainly switch on counts as off. */
export function readSignInOptions(body: unknown): SignInOptions | null {
  if (!body || typeof body !== "object") return null;
  const external = (body as { external?: unknown }).external;
  if (!external || typeof external !== "object") return null;
  const { google, email } = external as Record<string, unknown>;
  return { google: google === true, password: email === true };
}

export type GoogleReturn = { kind: "code"; code: string } | { kind: "refused" } | { kind: "failed" };

/**
 * What the address says when the browser comes back from Google: a one-time code, or a refusal.
 * Null when it is an ordinary visit to the desk.
 */
export function readGoogleReturn(search: string): GoogleReturn | null {
  const params = new URLSearchParams(search);
  const error = params.get("error");
  if (error !== null) return error === "server_error" || error === "temporarily_unavailable" ? { kind: "failed" } : { kind: "refused" };
  const code = params.get("code");
  if (code === null) return null;
  return /^[A-Za-z0-9._~-]{8,512}$/.test(code) ? { kind: "code", code } : { kind: "refused" };
}

/** The secret's shape: 43 to 128 letters, digits and the four marks the method allows. */
export function isVerifier(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._~-]{43,128}$/.test(value);
}

export interface TokenClaims {
  /** The user the token was issued to. */
  sub: string;
  /** When the token stops working, in seconds since 1970. */
  exp: number;
  /** When the person typed their password, where the token says so. */
  signedInAt: number | null;
}

/**
 * Reads who a session token is for and when it runs out. This proves nothing about the
 * token: the database checks its signature on every request. It is read here only to know
 * whose profile to ask for and when to renew.
 */
export function readClaims(token: string | undefined | null): TokenClaims | null {
  if (!token || token.length > 8192) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!payload || typeof payload !== "object") return null;
    const { sub, exp, amr } = payload as { sub?: unknown; exp?: unknown; amr?: unknown };
    if (typeof sub !== "string" || !UUID.test(sub) || typeof exp !== "number" || !Number.isFinite(exp)) return null;
    const times = Array.isArray(amr)
      ? amr.map((m) => (m && typeof m === "object" ? (m as { timestamp?: unknown }).timestamp : null)).filter((t): t is number => typeof t === "number" && Number.isFinite(t))
      : [];
    return { sub, exp, signedInAt: times.length ? Math.min(...times) : null };
  } catch {
    return null;
  }
}

/** True while the token has more than `marginSeconds` left. */
export function isFresh(claims: TokenClaims, nowMs: number, marginSeconds = 60): boolean {
  return claims.exp - nowMs / 1000 > marginSeconds;
}

/** True once the sign-in is older than a working session may be. */
export function isOverdue(claims: TokenClaims, nowMs: number): boolean {
  return claims.signedInAt !== null && nowMs / 1000 - claims.signedInAt > SESSION_HOURS * 3600;
}

// ---------------------------------------------------------------------------
// A decision on a submission
// ---------------------------------------------------------------------------

export interface Decision {
  id: string;
  /** The status the moderator was looking at. The change is made only if it still holds. */
  from: SubmissionStatus;
  status: SubmissionStatus;
  note: string | null;
}

export type DecisionProblem = "invalid" | "note_required" | "note_long";

/**
 * Checks what the browser sent before anything reaches the database. Declining needs a
 * reason, so that whoever reads the queue later can see why.
 */
export function readDecision(input: unknown): { ok: true; decision: Decision } | { ok: false; problem: DecisionProblem } {
  if (!input || typeof input !== "object") return { ok: false, problem: "invalid" };
  const { id, from, status, note } = input as Record<string, unknown>;
  if (typeof id !== "string" || !UUID.test(id) || !isSubmissionStatus(from) || !isSubmissionStatus(status)) return { ok: false, problem: "invalid" };
  if (note !== null && note !== undefined && typeof note !== "string") return { ok: false, problem: "invalid" };
  const text = typeof note === "string" ? note.trim() : "";
  if (text.length > NOTE_MAX) return { ok: false, problem: "note_long" };
  if (status === "rejected" && text.length < 3) return { ok: false, problem: "note_required" };
  return { ok: true, decision: { id: id.toLowerCase(), from, status, note: text || null } };
}

// ---------------------------------------------------------------------------
// Outside resources: videos, articles, photographs and other material elsewhere
// ---------------------------------------------------------------------------
//
// A resource is shown to readers only after an editor approves it, and it is never evidence:
// a video can be worth watching without every claim in it being true. These rules mirror the
// database's (migration 0007), which decides in the end.

export const RESOURCE_STATES = ["pending", "on_hold", "approved", "rejected"] as const;
export type ResourceState = (typeof RESOURCE_STATES)[number];

export function isResourceState(value: unknown): value is ResourceState {
  return typeof value === "string" && (RESOURCE_STATES as readonly string[]).includes(value);
}

export const RESOURCE_KINDS = ["video", "article", "photograph", "archive", "official", "other"] as const;
export const PUBLISHER_TYPES = ["temple_or_devaswom", "government", "university", "cultural_institution", "news_media", "independent_creator", "commercial", "unknown"] as const;
export const RESOURCE_NATURES = ["educational", "documentary", "promotional", "devotional", "news", "unclassified"] as const;
export const RESOURCE_TOPICS = ["history", "architecture", "deity", "festival", "ritual", "legend", "art_form", "visitor_information", "conservation", "inscription", "interview", "general"] as const;
export const CLAIMS_SUPPORT = ["not_assessed", "independent_support", "partial_support", "no_independent_support"] as const;
export const CONTENT_SEEN = ["not_recorded", "provider_data_only", "title_only", "title_and_description", "seen_in_part", "seen_in_full"] as const;

export type ClaimsSupport = (typeof CLAIMS_SUPPORT)[number];

/** Editors and the owner decide on resources; researchers prepare them. */
export const RESOURCE_EDITOR_ROLE: StaffRole = "editor";

/** The database's limits on a reason. */
export const REASON_MIN = 3;
export const REASON_MAX = 2000;

export interface ResourceDecision {
  id: string;
  /** The state the editor was looking at. The decision is recorded only if it still holds. */
  from: ResourceState;
  /** "pending" sends the resource back to the queue. */
  decision: ResourceState;
  reason: string;
  /** The editor says they watched, listened to or read the resource themselves. Approval needs it. */
  seen: boolean;
}

export type ResourceDecisionProblem = "invalid" | "same" | "reason_required" | "reason_long" | "needs_viewing";

/** Checks an editor's decision on a resource before anything reaches the database. Every decision needs a reason. */
export function readResourceDecision(input: unknown): { ok: true; decision: ResourceDecision } | { ok: false; problem: ResourceDecisionProblem } {
  if (!input || typeof input !== "object") return { ok: false, problem: "invalid" };
  const { id, from, decision, reason, seen } = input as Record<string, unknown>;
  if (typeof id !== "string" || !UUID.test(id) || !isResourceState(from) || !isResourceState(decision)) return { ok: false, problem: "invalid" };
  if (typeof reason !== "string" || typeof seen !== "boolean") return { ok: false, problem: "invalid" };
  if (decision === from) return { ok: false, problem: "same" };
  const text = reason.trim();
  if (text.length > REASON_MAX) return { ok: false, problem: "reason_long" };
  if (text.length < REASON_MIN) return { ok: false, problem: "reason_required" };
  if (decision === "approved" && !seen) return { ok: false, problem: "needs_viewing" };
  return { ok: true, decision: { id: id.toLowerCase(), from, decision, reason: text, seen } };
}

/** Checks a change to whether a resource's claims have independent support. */
export function readClaimsSupport(input: unknown): { id: string; support: ClaimsSupport } | null {
  if (!input || typeof input !== "object") return null;
  const { id, support } = input as Record<string, unknown>;
  if (typeof id !== "string" || !UUID.test(id) || typeof support !== "string" || !(CLAIMS_SUPPORT as readonly string[]).includes(support)) return null;
  return { id: id.toLowerCase(), support: support as ClaimsSupport };
}

// ---------------------------------------------------------------------------
// Adding an outside resource
// ---------------------------------------------------------------------------

export const RESOURCE_LANGUAGES = ["ml", "en", "sa", "ta", "hi", "kn"] as const;
export const MAX_LINKED_RECORDS = 20;

export type ResourceProvider = "youtube" | "vimeo" | "internet_archive" | "wikimedia_commons" | "web";

/** Which service an address belongs to, and the video's own id where the service has one. */
export function detectProvider(url: string): { provider: ResourceProvider; ref: string | null } {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { provider: "web", ref: null };
  }
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
  const id = /^[A-Za-z0-9_-]{11}$/;
  if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
    const v = u.searchParams.get("v");
    if (u.pathname === "/watch" && v && id.test(v)) return { provider: "youtube", ref: v };
    const m = /^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})(?:[/?]|$)/.exec(u.pathname);
    if (m) return { provider: "youtube", ref: m[1] };
    return { provider: "web", ref: null };
  }
  if (host === "youtu.be") {
    const ref = u.pathname.slice(1).split("/")[0];
    return id.test(ref) ? { provider: "youtube", ref } : { provider: "web", ref: null };
  }
  if (host === "vimeo.com") {
    const m = /^\/(\d{4,12})(?:\/|$)/.exec(u.pathname);
    return { provider: "vimeo", ref: m ? m[1] : null };
  }
  if (host === "archive.org") {
    const m = /^\/details\/([A-Za-z0-9._-]{1,100})/.exec(u.pathname);
    return { provider: "internet_archive", ref: m ? m[1] : null };
  }
  if (host === "commons.wikimedia.org") return { provider: "wikimedia_commons", ref: null };
  return { provider: "web", ref: null };
}

/** "754", "12:34" or "1:02:03" to seconds. Null for anything else. */
export function readDuration(text: string): number | null {
  const t = text.trim();
  if (/^\d{1,6}$/.test(t)) return Number(t) || null;
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(t);
  if (!m) return null;
  const seconds = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return seconds >= 1 && seconds <= 172800 ? seconds : null;
}

/** "2021", "2021-03" or "2021-03-07" to a date and how precise it is. */
export function readPublished(text: string): { on: string; precision: "day" | "month" | "year" } | null {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(text.trim());
  if (!m) return null;
  const [, y, mo, d] = m;
  const year = Number(y);
  if (year < 1800 || year > 2100) return null;
  if (mo && (Number(mo) < 1 || Number(mo) > 12)) return null;
  if (d) {
    const date = new Date(Date.UTC(year, Number(mo) - 1, Number(d)));
    if (date.getUTCDate() !== Number(d)) return null;
    return { on: `${y}-${mo}-${d}`, precision: "day" };
  }
  return mo ? { on: `${y}-${mo}-01`, precision: "month" } : { on: `${y}-01-01`, precision: "year" };
}

export interface NewResource {
  url: string;
  provider: ResourceProvider;
  providerRef: string | null;
  kind: (typeof RESOURCE_KINDS)[number];
  title: string;
  titleLanguage: "en" | "ml" | null;
  creatorName: string | null;
  creatorUrl: string | null;
  publisherName: string | null;
  publisherType: (typeof PUBLISHER_TYPES)[number];
  published: { on: string; precision: "day" | "month" | "year" } | null;
  languageCodes: string[];
  durationSeconds: number | null;
  nature: (typeof RESOURCE_NATURES)[number];
  topics: string[];
  licence: string | null;
  embedAllowed: boolean | null;
  restricted: boolean;
  sites: { id: string; relevance: "main_subject" | "covers_in_part" }[];
  claimsToCheck: string | null;
  contentSeen: (typeof CONTENT_SEEN)[number];
  rightsNote: string | null;
  sensitivityNote: string | null;
  researchNotes: string | null;
}

export type NewResourceProblem = "invalid" | "url" | "title" | "date" | "duration" | "records" | "sensitivity_note" | "too_long";

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

/** Optional text: trimmed, empty becomes null, and too long is a problem. Anything that is not text is malformed. */
const BAD = Symbol("bad");
const LONG = Symbol("long");

/** Optional text: null when empty, a marker (never a string a person could type) when wrong. */
function optional(value: unknown, max: number): string | null | typeof LONG | typeof BAD {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return BAD;
  const t = value.trim();
  if (!t) return null;
  return t.length > max ? LONG : t;
}

function httpUrl(text: string): boolean {
  try {
    const u = new URL(text);
    return (u.protocol === "https:" || u.protocol === "http:") && text.length <= 1000;
  } catch {
    return false;
  }
}

/** Checks a new outside resource as an editor or researcher typed it, before anything reaches the database. */
export function readNewResource(input: unknown): { ok: true; resource: NewResource } | { ok: false; problem: NewResourceProblem } {
  if (!input || typeof input !== "object") return { ok: false, problem: "invalid" };
  const i = input as Record<string, unknown>;
  if (typeof i.url !== "string" || typeof i.title !== "string" || typeof i.restricted !== "boolean") return { ok: false, problem: "invalid" };
  if (!isOneOf(RESOURCE_KINDS, i.kind) || !isOneOf(PUBLISHER_TYPES, i.publisherType) || !isOneOf(RESOURCE_NATURES, i.nature) || !isOneOf(CONTENT_SEEN, i.contentSeen)) return { ok: false, problem: "invalid" };
  if (i.titleLanguage !== null && i.titleLanguage !== "en" && i.titleLanguage !== "ml") return { ok: false, problem: "invalid" };
  if (i.embedAllowed !== null && typeof i.embedAllowed !== "boolean") return { ok: false, problem: "invalid" };
  if (!Array.isArray(i.languageCodes) || !i.languageCodes.every((c) => isOneOf(RESOURCE_LANGUAGES, c))) return { ok: false, problem: "invalid" };
  if (!Array.isArray(i.topics) || !i.topics.every((c) => isOneOf(RESOURCE_TOPICS, c))) return { ok: false, problem: "invalid" };
  if (!Array.isArray(i.sites)) return { ok: false, problem: "invalid" };

  const url = i.url.trim();
  if (!httpUrl(url)) return { ok: false, problem: "url" };
  const title = i.title.trim();
  if (!title) return { ok: false, problem: "title" };
  if (title.length > 300) return { ok: false, problem: "too_long" };

  const texts = {
    creatorName: optional(i.creatorName, 200), creatorUrl: optional(i.creatorUrl, 1000), publisherName: optional(i.publisherName, 200), licence: optional(i.licence, 200),
    claimsToCheck: optional(i.claimsToCheck, 4000), rightsNote: optional(i.rightsNote, 1000), sensitivityNote: optional(i.sensitivityNote, 1000), researchNotes: optional(i.researchNotes, 4000),
    published: optional(i.published, 10), duration: optional(i.duration, 10),
  };
  const values = Object.values(texts);
  if (values.includes(BAD)) return { ok: false, problem: "invalid" };
  if (values.includes(LONG)) return { ok: false, problem: "too_long" };
  const t = texts as Record<keyof typeof texts, string | null>;
  if (t.creatorUrl && !httpUrl(t.creatorUrl)) return { ok: false, problem: "url" };

  const published = t.published ? readPublished(t.published) : null;
  if (t.published && !published) return { ok: false, problem: "date" };
  const durationSeconds = t.duration ? readDuration(t.duration) : null;
  if (t.duration && !durationSeconds) return { ok: false, problem: "duration" };

  const sites: NewResource["sites"] = [];
  for (const s of i.sites) {
    if (!s || typeof s !== "object") return { ok: false, problem: "invalid" };
    const { id, relevance } = s as Record<string, unknown>;
    if (typeof id !== "string" || !UUID.test(id) || (relevance !== "main_subject" && relevance !== "covers_in_part")) return { ok: false, problem: "invalid" };
    if (!sites.some((x) => x.id === id.toLowerCase())) sites.push({ id: id.toLowerCase(), relevance });
  }
  if (sites.length < 1 || sites.length > MAX_LINKED_RECORDS) return { ok: false, problem: "records" };
  // Whoever marks something restricted says why, so the editor who reads it later knows what to protect.
  if (i.restricted && !t.sensitivityNote) return { ok: false, problem: "sensitivity_note" };

  const { provider, ref } = detectProvider(url);
  return {
    ok: true,
    resource: {
      url, provider, providerRef: ref, kind: i.kind, title, titleLanguage: i.titleLanguage as "en" | "ml" | null,
      creatorName: t.creatorName, creatorUrl: t.creatorUrl, publisherName: t.publisherName, publisherType: i.publisherType,
      published, languageCodes: [...new Set(i.languageCodes as string[])], durationSeconds, nature: i.nature,
      topics: [...new Set(i.topics as string[])], licence: t.licence, embedAllowed: i.embedAllowed as boolean | null, restricted: i.restricted,
      sites, claimsToCheck: t.claimsToCheck, contentSeen: i.contentSeen, rightsNote: t.rightsNote, sensitivityNote: t.sensitivityNote, researchNotes: t.researchNotes,
    },
  };
}

/** A name to look records up by: letters of any script, digits, spaces and hyphens, nothing that could change the query. */
export function readRecordQuery(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const q = input.normalize("NFC").replace(/[^\p{L}\p{M}\p{N} -]/gu, " ").replace(/\s+/g, " ").trim();
  return q.length >= 2 && q.length <= 60 ? q : null;
}
