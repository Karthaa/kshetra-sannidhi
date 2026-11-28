"use server";

import { REFERENCE, isTopic } from "@/lib/contribute";
import { publicClient } from "@/lib/supabase";

export type ContributeError = "generic" | "message" | "url" | "email" | "rights" | "busy";
export interface ContributeState {
  ok: boolean;
  error?: ContributeError;
  /** The reference number the database gave this submission. */
  reference?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(form: FormData, key: string, max: number): string | null {
  const v = form.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
}

/**
 * Stores a public submission for moderation and returns its reference number.
 * It runs as the public role through one database function, which sets only the
 * fields a sender may supply. Nothing here can change a record, and the call is
 * never repeated on failure, so one press stores at most one submission.
 */
export async function submitContribution(_prev: ContributeState, form: FormData): Promise<ContributeState> {
  // Honeypot: a field people never see. Bots that fill it get a polite success and nothing is stored.
  if (text(form, "website", 200)) return { ok: true };

  const message = text(form, "message", 4900);
  if (!message || message.length < 10) return { ok: false, error: "message" };

  const evidenceUrl = text(form, "evidence_url", 1000);
  if (evidenceUrl && !/^https?:\/\//i.test(evidenceUrl)) return { ok: false, error: "url" };

  const email = text(form, "email", 254);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "email" };

  const asked = text(form, "topic", 40) ?? undefined;
  const topic = isTopic(asked) ? asked : "other";
  // A photograph is only accepted for consideration with a statement of rights.
  const rights = form.get("rights") === "yes";
  if (topic === "image" && !rights) return { ok: false, error: "rights" };

  const siteId = text(form, "site_id", 40);
  const { data, error } = await publicClient().rpc("submit_contribution", {
    p_topic: topic,
    p_message: message,
    p_site_id: siteId && UUID.test(siteId) ? siteId : null,
    p_subject: text(form, "subject", 300),
    p_evidence_url: evidenceUrl,
    p_evidence_note: text(form, "evidence_note", 2000),
    p_language_code: text(form, "language_code", 5) === "ml" ? "ml" : "en",
    p_submitter_name: text(form, "name", 120),
    p_submitter_email: email,
    p_rights_confirmed: topic === "image" && rights,
  });
  if (error) {
    // The database refuses new submissions for a while when too many arrive at once.
    if (error.code === "PT429" || /rate_limited/.test(error.message)) return { ok: false, error: "busy" };
    console.error("submission failed:", error.code, error.message);
    return { ok: false, error: "generic" };
  }
  if (typeof data !== "string" || !REFERENCE.test(data)) {
    console.error("submission stored without a readable reference");
    return { ok: false, error: "generic" };
  }
  return { ok: true, reference: data };
}
