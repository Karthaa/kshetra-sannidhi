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
