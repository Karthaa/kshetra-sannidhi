"use server";

import { publicClient } from "@/lib/supabase";

export type ContributeError = "generic" | "message" | "url" | "email" | "rights";
export interface ContributeState {
  ok: boolean;
  error?: ContributeError;
}

// What the reader chose on the form, and how it is stored. The database knows
// five kinds; "a source" and "out of date" are stored under the nearest kind
// with a plain-text marker so an editor can still tell them apart.
const TOPICS: Record<string, { kind: string; marker?: string }> = {
  new_site: { kind: "new_site" },
  new_information: { kind: "new_information" },
  correction: { kind: "correction" },
  source: { kind: "new_information", marker: "[Source suggestion]" },
  outdated: { kind: "correction", marker: "[Out of date]" },
  image: { kind: "image", marker: "[Photograph offer. The sender confirmed they may share it.]" },
  other: { kind: "other" },
};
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

  const message = text(form, "message", 4900);
  if (!message || message.length < 10) return { ok: false, error: "message" };

  const evidenceUrl = text(form, "evidence_url", 1000);
  if (evidenceUrl && !/^https?:\/\//i.test(evidenceUrl)) return { ok: false, error: "url" };

  const email = text(form, "email", 254);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "email" };

  const topic = TOPICS[text(form, "topic", 40) ?? "other"] ?? TOPICS.other;
  // A photograph is only accepted for consideration with a statement of rights.
  if (topic.kind === "image" && form.get("rights") !== "yes") return { ok: false, error: "rights" };

  const siteId = text(form, "site_id", 40);
  const language = text(form, "language_code", 5);

  const { error } = await publicClient().from("submissions").insert({
    kind: topic.kind,
    site_id: siteId && UUID.test(siteId) ? siteId : null,
    subject: text(form, "subject", 300),
    message: topic.marker ? `${topic.marker}\n${message}` : message,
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
