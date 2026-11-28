// Shared by the contribution page (server) and its form (browser).

// The guided paths, in the order they are offered. The database knows the same names.
export const TOPIC_KEYS = ["new_site", "correction", "outdated", "history", "ritual", "story", "source", "image", "new_information"] as const;
export type Topic = (typeof TOPIC_KEYS)[number];

/** A submission's reference number, as the database issues it. */
export const REFERENCE = /^KS-[0-9A-F]{5}-[0-9A-F]{5}$/;

export function isTopic(value: string | undefined): value is Topic {
  return !!value && (TOPIC_KEYS as readonly string[]).includes(value);
}
