"use server";

import { publicClient } from "@/lib/supabase";

export type ContributeError = "generic" | "message" | "url" | "email";
export interface ContributeState {
  ok: boolean;
  error?: ContributeError;
}

const KINDS = new Set(["correction", "new_information", "new_site", "other"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(form: FormData, key: string, max: number): string | null {
  const v = form.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
}

/**
 * Stores a public submission for moderation. It runs as the public role, which
 * may only insert into `submissions`; nothing here can change a record.
 */
export async function submitContribution(_prev: ContributeState, form: FormData): Promise<ContributeState> {
  // Honeypot: a field people never see. Bots that fill it get a polite success and nothing is stored.
  if (text(form, "website", 200)) return { ok: true };

  const message = text(form, "message", 5000);
  if (!message || message.length < 10) return { ok: false, error: "message" };

  const evidenceUrl = text(form, "evidence_url", 1000);
  if (evidenceUrl && !/^https?:\/\//i.test(evidenceUrl)) return { ok: false, error: "url" };

  const email = text(form, "email", 254);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "email" };

  const kind = text(form, "kind", 40) ?? "other";
  const siteId = text(form, "site_id", 40);
  const language = text(form, "language_code", 5);

  const { error } = await publicClient().from("submissions").insert({
    kind: KINDS.has(kind) ? kind : "other",
    site_id: siteId && UUID.test(siteId) ? siteId : null,
    subject: text(form, "subject", 300),
    message,
    evidence_url: evidenceUrl,
    evidence_note: text(form, "evidence_note", 2000),
    language_code: language === "ml" ? "ml" : "en",
    submitter_name: text(form, "name", 120),
    submitter_email: email,
  });
  if (error) {
    console.error("submission failed:", error.code, error.message);
    return { ok: false, error: "generic" };
  }
  return { ok: true };
}
