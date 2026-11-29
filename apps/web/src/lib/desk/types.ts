// What the editor's desk passes between the server and the browser. Plain data only.

import type { ClaimsSupport, DecisionProblem, NewResourceProblem, ResourceDecisionProblem, ResourceState, StaffRole, SubmissionStatus } from "./rules";

/** The signed-in member of staff, as the desk shows them. */
export interface DeskUser {
  name: string | null;
  role: StaffRole;
  /** True for a reviewer and above: the people who may read the submissions and decide on them. */
  canModerate: boolean;
  /** True for an editor and above: the people who may approve, hold or reject outside resources. */
  canDecideResources: boolean;
}

/**
 * Whether someone is signed in. "unavailable" means the question could not be answered,
 * which is not the same as being signed out.
 */
export type DeskStatus = { state: "signed_out" } | { state: "unavailable" } | { state: "signed_in"; user: DeskUser };

/**
 * Why a sign-in did not open the desk. "google_refused": Google sign-in was cancelled, or the
 * Google account is not a staff account. "google_expired": the browser came back without the
 * secret it left, because it took too long or started in another browser.
 */
export type SignInError = "invalid" | "busy" | "unavailable" | "google_refused" | "google_expired";
export interface SignInState {
  status?: DeskStatus;
  error?: SignInError;
}

/** One public submission, as a moderator reads it. */
export interface DeskSubmission {
  id: string;
  reference: string;
  /** The guided path the sender chose on the form, where they chose one. */
  topic: string | null;
  status: SubmissionStatus;
  subject: string | null;
  message: string;
  evidenceUrl: string | null;
  evidenceNote: string | null;
  languageCode: string;
  senderName: string | null;
  senderEmail: string | null;
  rightsConfirmed: boolean;
  createdAt: string;
  /** The record the sender chose, if any. `isPublic` is true only when readers can open that record. */
  site: { nameEn: string | null; nameMl: string | null; slug: string | null; isPublic: boolean } | null;
  moderatorNote: string | null;
  handledByName: string | null;
  handledAt: string | null;
}

export interface DeskQueue {
  shown: SubmissionStatus;
  counts: Record<SubmissionStatus, number>;
  items: DeskSubmission[];
  /** True when there are more in this list than one view shows. */
  more: boolean;
}

/** Where to send the browser to sign in with Google. */
export type GoogleStartResult = { ok: true; url: string } | { ok: false; error: "unavailable" };

export type DeskRefusal = "signed_out" | "forbidden" | "unavailable";
export type QueueResult = { ok: true; queue: DeskQueue } | { ok: false; error: DeskRefusal };
export type DecideResult = { ok: true } | { ok: false; error: DeskRefusal | DecisionProblem | "stale" };

/** A record an outside resource is linked to. */
export interface ResourceSite {
  nameEn: string | null;
  nameMl: string | null;
  slug: string | null;
  /** True only when readers can open that record. */
  isPublic: boolean;
  relevance: "main_subject" | "covers_in_part";
}

export interface ResourceDecisionEntry {
  decision: ResourceState;
  reason: string;
  seenByEditor: boolean;
  decidedByName: string | null;
  decidedAt: string;
}

/** One outside resource, as staff read it. */
export interface DeskResource {
  id: string;
  kind: string;
  url: string;
  provider: string;
  providerRef: string | null;
  title: string;
  titleLanguage: string | null;
  creatorName: string | null;
  creatorUrl: string | null;
  publisherName: string | null;
  publisherType: string;
  publishedOn: string | null;
  publishedPrecision: "day" | "month" | "year" | null;
  languageCodes: string[];
  durationSeconds: number | null;
  nature: string;
  topics: string[];
  embedAllowed: boolean | null;
  licence: string | null;
  restricted: boolean;
  state: ResourceState;
  createdAt: string;
  sites: ResourceSite[];
  /** The researchers' working notes. Null when none were written. */
  notes: {
    claimsToCheck: string | null;
    claimsSupport: ClaimsSupport;
    contentSeen: string;
    rightsNote: string | null;
    sensitivityNote: string | null;
    researchNotes: string | null;
  } | null;
  /** Newest first. */
  decisions: ResourceDecisionEntry[];
}

export interface ResourceQueue {
  shown: ResourceState;
  counts: Record<ResourceState, number>;
  items: DeskResource[];
  more: boolean;
}

export type ResourceQueueResult = { ok: true; queue: ResourceQueue } | { ok: false; error: DeskRefusal };
export type ResourceDecideResult = { ok: true } | { ok: false; error: DeskRefusal | ResourceDecisionProblem | "stale" | "restricted" | "needs_credit" };
export type ClaimsSupportResult = { ok: true } | { ok: false; error: DeskRefusal | "invalid" | "stale" };

/** A record a resource can be linked to, as the record finder lists it. */
export interface RecordMatch {
  id: string;
  nameEn: string | null;
  nameMl: string | null;
  district: string | null;
  isPublic: boolean;
}

export type RecordSearchResult = { ok: true; matches: RecordMatch[] } | { ok: false; error: DeskRefusal };
/** `missing` names the part that could not be written after the resource itself was added. */
export type AddResourceResult =
  | { ok: true; id: string; missing: null | "links" | "notes" }
  | { ok: false; error: DeskRefusal | NewResourceProblem | "duplicate" };
