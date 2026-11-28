// Shared by the contribution page (server) and its form (browser).

export const TOPIC_KEYS = ["new_site", "new_information", "correction", "source", "outdated", "image"] as const;
export type Topic = (typeof TOPIC_KEYS)[number];

export function isTopic(value: string | undefined): value is Topic {
  return !!value && (TOPIC_KEYS as readonly string[]).includes(value);
}
