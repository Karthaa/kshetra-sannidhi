"use client";

import { BookMarked, BookOpen, Camera, CircleCheck, FilePlus2, Flame, History, Landmark, MapPinPlus, PencilLine, type LucideIcon } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitContribution, type ContributeState } from "@/app/[lang]/contribute/actions";
import { CopyButton } from "@/components/CopyButton";
import type { Locale } from "@/i18n/config";
import { TOPIC_KEYS, type Topic } from "@/lib/contribute";

const TOPIC_ICON: Record<Topic, LucideIcon> = {
  new_site: MapPinPlus,
  correction: PencilLine,
  outdated: History,
  history: Landmark,
  ritual: Flame,
  story: BookOpen,
  source: BookMarked,
  image: Camera,
  new_information: FilePlus2,
};

/** Text for the form. Plain strings only, so it can cross to the browser. */
export interface ContributeStrings {
  topicLabel: string;
  topics: Record<Topic, { title: string; body: string }>;
  hints: Partial<Record<Topic, string>>;
  imageNote: string;
  imageRights: string;
  site: string;
  siteNone: string;
  subject: string;
  message: string;
  messageHint: string;
  evidenceUrl: string;
  evidenceNote: string;
  name: string;
  email: string;
  privacy: string;
  submit: string;
  sending: string;
  thanksTitle: string;
  thanksBody: string;
  referenceLabel: string;
  referenceNote: string;
  reviewNote: string;
  copy: { copy: string; copied: string; failed: string; name: string };
  another: string;
  errors: Record<NonNullable<ContributeState["error"]>, string>;
}

const INITIAL: ContributeState = { ok: false };

function Label({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[0.94rem] font-semibold text-ink">
      {children}
      {hint && <span className="mt-0.5 block text-[0.86rem] font-normal text-ink-mute">{hint}</span>}
    </label>
  );
}

export function ContributeForm({ locale, t, sites, defaultSiteId, defaultTopic, defaultSubject }: { locale: Locale; t: ContributeStrings; sites: { id: string; label: string }[]; defaultSiteId?: string; defaultTopic?: Topic; defaultSubject?: string }) {
  const [state, action, pending] = useActionState(submitContribution, INITIAL);
  const [topic, setTopic] = useState<Topic>(defaultTopic ?? (defaultSiteId ? "correction" : "new_information"));

  // After sending, the reader is usually at the foot of a long form. Bring the confirmation,
  // and the reference number in it, into view and tell assistive technology where they are.
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!state.ok || !done.current) return;
    done.current.scrollIntoView({ block: "start" }); // the scroll margin on the panel clears the fixed header
    done.current.focus({ preventScroll: true });
  }, [state.ok]);

  if (state.ok) {
    return (
      <div ref={done} tabIndex={-1} role="status" className="scroll-mt-28 rounded-[var(--radius-panel)] bg-st-verified-bg px-7 py-9 focus:outline-none">
        <CircleCheck size={40} aria-hidden="true" className="text-st-verified" />
        <h2 className="h-section mt-4">{t.thanksTitle}</h2>
        <p className="mt-2 text-ink-soft">{t.thanksBody}</p>
        {state.reference && (
          <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5">
            <p className="text-[0.88rem] font-semibold text-ink-mute" id="reference-label">{t.referenceLabel}</p>
            <p className="mt-1 flex flex-wrap items-center gap-3">
              <span className="select-all font-mono text-[1.25rem] font-semibold tracking-wide text-ink" lang="en" aria-labelledby="reference-label">{state.reference}</span>
              <CopyButton text={state.reference} labels={t.copy} />
            </p>
            <p className="mt-2 text-[0.9rem] text-ink-soft">{t.referenceNote}</p>
          </div>
        )}
        <p className="mt-4 text-[0.95rem] text-ink-soft">{t.reviewNote}</p>
        <a href={`/${locale}/contribute`} className="btn btn-secondary mt-6">{t.another}</a>
      </div>
    );
  }

  const errorText = state.error ? t.errors[state.error] : null;

  return (
    <form action={action} className="space-y-7" noValidate>
      <input type="hidden" name="language_code" value={locale} />
      {/* Honeypot: hidden from people and from assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 text-[0.94rem] font-semibold text-ink">{t.topicLabel}</legend>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {TOPIC_KEYS.map((k) => {
            const Icon = TOPIC_ICON[k];
            return (
              <label
                key={k}
                className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-card)] border border-line-strong bg-surface p-3.5 transition-colors duration-[var(--duration-fast)] hover:border-ink-mute has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-[2.5px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
              >
                <input type="radio" name="topic" value={k} checked={topic === k} onChange={() => setTopic(k)} className="sr-only" />
                <Icon size={21} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
                <span>
                  <span className="block font-semibold leading-snug">{t.topics[k].title}</span>
                  <span className="block text-[0.88rem] text-ink-soft">{t.topics[k].body}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {errorText && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-st-disputed-bg px-4 py-3 text-[0.96rem] font-semibold text-st-disputed">
          {errorText}
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label htmlFor="site_id">{t.site}</Label>
          <select id="site_id" name="site_id" className="field" defaultValue={defaultSiteId ?? ""}>
            <option value="">{t.siteNone}</option>
            {sites.map((s) => (<option key={s.id} value={s.id}>{s.label}</option>))}
          </select>
        </div>
        <div>
          <Label htmlFor="subject">{t.subject}</Label>
          <input id="subject" name="subject" type="text" maxLength={300} className="field" autoComplete="off" defaultValue={defaultSubject} />
        </div>
      </div>

      {topic === "image" && (
        <div className="rounded-[var(--radius-card)] bg-accent-soft px-4 py-3.5 text-[0.95rem]">
          <p>{t.imageNote}</p>
          <label className="mt-3 flex cursor-pointer items-start gap-3 font-semibold">
            <input type="checkbox" name="rights" value="yes" required className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-brand)]" aria-invalid={state.error === "rights" || undefined} />
            <span>{t.imageRights}</span>
          </label>
        </div>
      )}

      <div>
        <Label htmlFor="message" hint={t.hints[topic] ?? t.messageHint}>{t.message}</Label>
        <textarea id="message" name="message" required minLength={10} maxLength={4900} rows={6} className="field" aria-invalid={state.error === "message" || undefined} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label htmlFor="evidence_url">{t.evidenceUrl}</Label>
          <input id="evidence_url" name="evidence_url" type="url" inputMode="url" maxLength={1000} placeholder="https://" autoComplete="off" spellCheck={false} className="field" aria-invalid={state.error === "url" || undefined} />
        </div>
        <div>
          <Label htmlFor="evidence_note">{t.evidenceNote}</Label>
          <input id="evidence_note" name="evidence_note" type="text" maxLength={2000} autoComplete="off" className="field" />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label htmlFor="name">{t.name}</Label>
          <input id="name" name="name" type="text" maxLength={120} autoComplete="name" className="field" />
        </div>
        <div>
          <Label htmlFor="email">{t.email}</Label>
          <input id="email" name="email" type="email" maxLength={254} autoComplete="email" spellCheck={false} className="field" aria-invalid={state.error === "email" || undefined} />
        </div>
      </div>
      <p className="text-[0.88rem] text-ink-mute">{t.privacy}</p>

      <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending}>
        {pending ? t.sending : t.submit}
      </button>
    </form>
  );
}
