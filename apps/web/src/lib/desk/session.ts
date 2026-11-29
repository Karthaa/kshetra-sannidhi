// The editor's desk: the signed-in session.
//
// A member of staff signs in with their own email address and password. Both go straight
// to the database's sign-in service and are never stored or logged here. What comes back
// is a short-lived token and a renewal token, kept in cookies that scripts cannot read.
// Every database request the desk makes carries the short-lived token, so the database,
// and not this code, decides what that person may read or change.
//
// Cookies can be written only while a form or a button press is being handled (a server
// action), so this module is used from src/app/[lang]/desk/actions.ts and nowhere else.

import { createHash, randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { siteUrl } from "@/lib/meta";
import { resilientFetch, supabaseSettings } from "@/lib/supabase";
import {
  ACCESS_COOKIE, DESK_ROLE, MODERATOR_ROLE, PKCE_COOKIE, RESOURCE_EDITOR_ROLE, PKCE_MINUTES, REFRESH_COOKIE, SESSION_HOURS,
  cookieOptions, isFresh, isOverdue, isStaffRole, isVerifier, pkceCookieOptions, readClaims, readSignInOptions, roleAtLeast,
  type Credentials, type SignInOptions,
} from "./rules";
import type { DeskUser } from "./types";

type Jar = Awaited<ReturnType<typeof cookies>>;

/** Over HTTPS the cookies are marked Secure and bound to this exact host. */
const SECURE = siteUrl.startsWith("https://");
const ACCESS = `${SECURE ? "__Host-" : ""}${ACCESS_COOKIE}`;
const REFRESH = `${SECURE ? "__Host-" : ""}${REFRESH_COOKIE}`;
const PKCE = `${SECURE ? "__Host-" : ""}${PKCE_COOKIE}`;

interface Tokens {
  access: string;
  refresh: string;
  expiresIn: number;
}

export type DeskSession =
  | { state: "signed_out" }
  /** The database or the sign-in service did not answer. Nobody is signed out because of that. */
  | { state: "unavailable" }
  | { state: "signed_in"; id: string; db: SupabaseClient; user: DeskUser };

// ---------------------------------------------------------------------------
// Talking to the sign-in service
// ---------------------------------------------------------------------------

/** One request to the sign-in service. Null when it could not be reached in time. It is never repeated. */
async function askAuth(path: string, body: unknown, accessToken?: string): Promise<{ status: number; body: unknown } | null> {
  const { url, key } = supabaseSettings();
  try {
    const res = await resilientFetch(`${url}/auth/v1/${path}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await res.text();
    try {
      return { status: res.status, body: text ? JSON.parse(text) : null };
    } catch {
      return { status: res.status, body: null };
    }
  } catch {
    return null;
  }
}

function readTokens(body: unknown): Tokens | null {
  if (!body || typeof body !== "object") return null;
  const { access_token: access, refresh_token: refresh, expires_in: expiresIn } = body as Record<string, unknown>;
  if (typeof access !== "string" || typeof refresh !== "string" || !refresh || !readClaims(access)) return null;
  return { access, refresh, expiresIn: typeof expiresIn === "number" && expiresIn > 0 ? expiresIn : 3600 };
}

/** The service's own short name for a refusal, for the server's log. Never the address or the password. */
function refusalCode(body: unknown): string {
  const code = body && typeof body === "object" ? (body as Record<string, unknown>).error_code ?? (body as Record<string, unknown>).error : null;
  return typeof code === "string" ? code.slice(0, 60) : "unknown";
}

async function renew(refresh: string): Promise<Tokens | "refused" | "unavailable"> {
  if (refresh.length > 512) return "refused";
  const answer = await askAuth("token?grant_type=refresh_token", { refresh_token: refresh });
  if (!answer || answer.status >= 500 || answer.status === 429) return "unavailable";
  return (answer.status === 200 ? readTokens(answer.body) : null) ?? "refused";
}

/** Ends this one session at the sign-in service, so its renewal token stops working too. */
async function endSession(access: string): Promise<void> {
  await askAuth("logout?scope=local", {}, access);
}

// ---------------------------------------------------------------------------
// Cookies
// ---------------------------------------------------------------------------

function store(jar: Jar, tokens: Tokens): void {
  const signedInAt = readClaims(tokens.access)?.signedInAt;
  // The whole session ends twelve hours after the password was typed, however often it was renewed.
  const left = signedInAt ? signedInAt + SESSION_HOURS * 3600 - Date.now() / 1000 : SESSION_HOURS * 3600;
  jar.set(ACCESS, tokens.access, cookieOptions(SECURE, Math.min(tokens.expiresIn, left)));
  jar.set(REFRESH, tokens.refresh, cookieOptions(SECURE, left));
}

function forget(jar: Jar): void {
  jar.set(ACCESS, "", cookieOptions(SECURE, 0));
  jar.set(REFRESH, "", cookieOptions(SECURE, 0));
}

// ---------------------------------------------------------------------------
// Who is signed in
// ---------------------------------------------------------------------------

/** A database client that acts as the signed-in person. The database checks the token on every request. */
function staffClient(access: string): SupabaseClient {
  const { url, key } = supabaseSettings();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: resilientFetch, headers: { Authorization: `Bearer ${access}` } },
  });
}

type Lookup =
  | { found: "staff"; id: string; db: SupabaseClient; user: DeskUser }
  /** The token works, and its owner has no active staff role. */
  | { found: "not_staff" }
  /** The database did not accept the token. */
  | { found: "refused" }
  | { found: "unavailable" };

/** Reads the person's own profile with their own token: the first thing the database is asked on every action. */
async function lookUp(access: string): Promise<Lookup> {
  const claims = readClaims(access);
  if (!claims) return { found: "refused" };
  const db = staffClient(access);
  try {
    const { data, error, status } = await db.from("profiles").select("display_name, role, is_active").eq("id", claims.sub).maybeSingle();
    if (error) {
      if (status === 401) return { found: "refused" };
      console.error("desk: reading the profile failed:", status, error.code);
      return { found: "unavailable" };
    }
    const role = data?.role;
    if (!data || data.is_active !== true || !isStaffRole(role) || !roleAtLeast(role, DESK_ROLE)) return { found: "not_staff" };
    const name = typeof data.display_name === "string" && data.display_name.trim() ? data.display_name.trim() : null;
    return { found: "staff", id: claims.sub, db, user: { name, role, canModerate: roleAtLeast(role, MODERATOR_ROLE), canDecideResources: roleAtLeast(role, RESOURCE_EDITOR_ROLE) } };
  } catch {
    return { found: "unavailable" };
  }
}

/**
 * Who is making this request. The short-lived token is renewed when it has run out, the
 * profile is read afresh every time, and an account that has lost its staff role, or was
 * switched off, is signed out on its next action.
 */
export async function deskSession(): Promise<DeskSession> {
  const jar = await cookies();
  let access = jar.get(ACCESS)?.value ?? null;
  const refresh = jar.get(REFRESH)?.value ?? null;
  if (!access && !refresh) return { state: "signed_out" };

  const now = Date.now();
  let claims = readClaims(access);
  if (!claims || !isFresh(claims, now)) {
    const renewed = refresh ? await renew(refresh) : "refused";
    if (renewed === "unavailable") return { state: "unavailable" };
    if (renewed === "refused") {
      forget(jar);
      return { state: "signed_out" };
    }
    store(jar, renewed);
    access = renewed.access;
    claims = readClaims(access);
  }
  if (!access || !claims) {
    forget(jar);
    return { state: "signed_out" };
  }
  if (isOverdue(claims, now)) {
    await endSession(access);
    forget(jar);
    return { state: "signed_out" };
  }

  const who = await lookUp(access);
  if (who.found === "unavailable") return { state: "unavailable" };
  if (who.found !== "staff") {
    if (who.found === "not_staff") await endSession(access);
    forget(jar);
    return { state: "signed_out" };
  }
  return { state: "signed_in", id: who.id, db: who.db, user: who.user };
}

// ---------------------------------------------------------------------------
// Signing in and out
// ---------------------------------------------------------------------------

export type SignInOutcome = { result: "ok"; user: DeskUser } | { result: "invalid" | "busy" | "unavailable" | "expired" };

/**
 * Lets a new session in only if its owner is an active member of staff. Anyone else's session is
 * ended at once and gets the same answer as a wrong password.
 */
async function admit(tokens: Tokens): Promise<SignInOutcome> {
  const who = await lookUp(tokens.access);
  if (who.found !== "staff") {
    await endSession(tokens.access);
    if (who.found === "not_staff") console.error("desk: sign-in refused: the account has no staff role");
    return { result: who.found === "unavailable" ? "unavailable" : "invalid" };
  }
  store(await cookies(), tokens);
  return { result: "ok", user: who.user };
}

/**
 * Checks an address and password with the sign-in service. An account that exists and has
 * no staff role gets the same answer as a wrong password, and its session is ended at once.
 */
export async function signIn({ email, password }: Credentials): Promise<SignInOutcome> {
  const answer = await askAuth("token?grant_type=password", { email, password });
  if (!answer || answer.status >= 500) return { result: "unavailable" };
  if (answer.status === 429) return { result: "busy" };
  if (answer.status !== 200) {
    console.error("desk: sign-in refused:", answer.status, refusalCode(answer.body));
    return { result: "invalid" };
  }
  const tokens = readTokens(answer.body);
  if (!tokens) {
    console.error("desk: the sign-in service answered without a usable session");
    return { result: "unavailable" };
  }
  return admit(tokens);
}

/** Which ways of signing in the sign-in service offers right now. Null when it could not be asked. */
export async function signInOptions(): Promise<SignInOptions | null> {
  const { url, key } = supabaseSettings();
  try {
    const res = await resilientFetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, cache: "no-store" });
    return res.ok ? readSignInOptions(await res.json()) : null;
  } catch {
    return null;
  }
}

/**
 * Starts a Google sign-in: keeps a new secret in this browser's cookie, and gives the address of
 * the sign-in service's Google page, which carries only a fingerprint of the secret. The sign-in
 * service sends the browser back to `returnTo` with a one-time code.
 */
export async function startGoogle(returnTo: string): Promise<string> {
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  (await cookies()).set(PKCE, verifier, pkceCookieOptions(SECURE, PKCE_MINUTES * 60));
  const { url } = supabaseSettings();
  const query = new URLSearchParams({ provider: "google", redirect_to: returnTo, code_challenge: challenge, code_challenge_method: "s256" });
  return `${url}/auth/v1/authorize?${query}`;
}

/** Forgets a Google sign-in that did not come back with a code. */
export async function abandonGoogle(): Promise<void> {
  (await cookies()).set(PKCE, "", pkceCookieOptions(SECURE, 0));
}

/**
 * Finishes a Google sign-in: trades the one-time code, with the secret this browser kept, for a
 * session. The secret is used once and forgotten whatever the answer.
 */
export async function finishGoogle(code: string): Promise<SignInOutcome> {
  const jar = await cookies();
  const verifier = jar.get(PKCE)?.value;
  jar.set(PKCE, "", pkceCookieOptions(SECURE, 0));
  if (!isVerifier(verifier)) return { result: "expired" };
  const answer = await askAuth("token?grant_type=pkce", { auth_code: code, code_verifier: verifier });
  if (!answer || answer.status >= 500) return { result: "unavailable" };
  if (answer.status === 429) return { result: "busy" };
  if (answer.status !== 200) {
    console.error("desk: Google sign-in refused:", answer.status, refusalCode(answer.body));
    return { result: "invalid" };
  }
  const tokens = readTokens(answer.body);
  if (!tokens) {
    console.error("desk: the sign-in service answered without a usable session");
    return { result: "unavailable" };
  }
  return admit(tokens);
}

/** Ends the session at the sign-in service and removes the cookies. The cookies go even if the service cannot be reached. */
export async function signOut(): Promise<void> {
  const jar = await cookies();
  let access = jar.get(ACCESS)?.value ?? null;
  const refresh = jar.get(REFRESH)?.value ?? null;
  const claims = readClaims(access);
  // A session can be ended only with a token that still works, so an expired one is renewed first.
  if ((!claims || !isFresh(claims, Date.now(), 5)) && refresh) {
    const renewed = await renew(refresh);
    access = typeof renewed === "string" ? null : renewed.access;
  }
  if (access) await endSession(access);
  forget(jar);
}
