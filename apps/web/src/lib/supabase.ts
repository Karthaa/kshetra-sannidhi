import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isReadOnlyCopy, recordingFetch, replayFetch, snapshotMode } from "./snapshot";

let client: SupabaseClient | null = null;

/** One request may take this long. Three tries stay inside the time a build allows a cached read. */
const TIMEOUT_MS = 12_000;
const TRIES = 3;
/** Database functions that only read. Any other function call is treated as a write. */
const READ_FUNCTIONS = /\/rest\/v1\/rpc\/(search_sites|research_coverage)(\?|$)/;

/** A read can be repeated safely. A write cannot: the first attempt may already have been stored. */
function isRead(url: string, method: string): boolean {
  return method === "GET" || method === "HEAD" || (method === "POST" && READ_FUNCTIONS.test(url));
}

/**
 * `fetch` with a time limit, and a second and third try for reads that fail on the
 * network, time out or meet a gateway error. Writes get the time limit only.
 */
export async function resilientFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
  const tries = isRead(url, method) ? TRIES : 1;
  let failure: unknown;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const limit = AbortSignal.timeout(TIMEOUT_MS);
      const res = await fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
      if (attempt === tries || res.status < 502 || res.status > 504) return res;
      failure = new Error(`The database answered ${res.status}.`);
    } catch (e) {
      // The caller gave up; that is not a failure to retry.
      if (init?.signal?.aborted) throw e;
      failure = e;
    }
    if (attempt < tries) await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
  }
  throw failure;
}

/**
 * Where the database is and the publishable key that names this site to it. The site holds
 * no other key: what a request may see or change is decided in the database, for the public
 * and for signed-in staff alike. Never give this module a secret or service-role key.
 */
export function supabaseSettings(): { url: string; key: string } {
  if (isReadOnlyCopy()) throw new Error("This copy of the site runs without its database: nothing can be sent or signed in to.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }
  if (key.startsWith("sb_secret_") || key.includes("service_role")) {
    throw new Error("Refusing to start: a secret key was supplied where the publishable key belongs.");
  }
  return { url: url.replace(/\/+$/, ""), key };
}

/**
 * Read-only public client. It uses the publishable (client-side) key, so the
 * database's row level security decides what it can see.
 */
export function publicClient(): SupabaseClient {
  if (client) return client;
  const mode = snapshotMode();
  // Running from the saved copy, the client never reaches a database: the address is a placeholder.
  const { url, key } = mode === "replay" ? { url: "https://saved-copy.invalid", key: "saved-copy" } : supabaseSettings();
  const fetchWith = mode === "replay" ? replayFetch() : mode === "record" ? recordingFetch(resilientFetch) : resilientFetch;
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: fetchWith },
  });
  return client;
}
