"use client";

import { useActionState } from "react";
import { submitContribution, type ContributeState } from "@/app/[lang]/contribute/actions";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { CheckIcon } from "./icons";

type Strings = Dictionary["contribute"];

const INITIAL: ContributeState = { ok: false };

function Label({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-[0.92rem] font-semibold text-ink">
      {children}
      {hint && <span className="mt-0.5 block text-[0.84rem] font-normal text-ink-mute">{hint}</span>}
    </label>
  );
}

export function ContributeForm({ locale, t, sites, defaultSiteId }: { locale: Locale; t: Strings; sites: { id: string; label: string }[]; defaultSiteId?: string }) {
  const [state, action, pending] = useActionState(submitContribution, INITIAL);

  if (state.ok) {
    return (
      <div role="status" className="rounded-[var(--radius-card)] border border-st-verified/30 bg-st-verified-bg/60 p-7">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-st-verified text-white"><CheckIcon size={22} /></span>
        <h2 className="mt-4 text-[1.4rem]">{t.thanksTitle}</h2>
        <p className="mt-2 text-ink-soft">{t.thanksBody}</p>
        <a href={`/${locale}/contribute`} className="btn btn-ghost mt-5">{t.another}</a>
      </div>
    );
  }

  const errorText = state.error
    ? { generic: t.errorGeneric, message: t.errorMessage, url: t.errorUrl, email: t.errorEmail }[state.error]
    : null;

  return (
    <form action={action} className="space-y-5 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-card md:p-7" noValidate>
      <input type="hidden" name="language_code" value={locale} />
      {/* Honeypot: hidden from people and from assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {errorText && (
        <p role="alert" className="rounded-lg border border-st-disputed/40 bg-st-disputed-bg/70 px-4 py-3 text-[0.95rem] font-medium text-st-disputed">
          {errorText}
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label htmlFor="kind">{t.kind}</Label>
          <select id="kind" name="kind" className="field" defaultValue={defaultSiteId ? "correction" : "new_information"}>
            {(Object.keys(t.kinds) as (keyof Strings["kinds"])[]).map((k) => (<option key={k} value={k}>{t.kinds[k]}</option>))}
          </select>
        </div>
        <div>
          <Label htmlFor="site_id">{t.site}</Label>
          <select id="site_id" name="site_id" className="field" defaultValue={defaultSiteId ?? ""}>
            <option value="">{t.siteNone}</option>
            {sites.map((s) => (<option key={s.id} value={s.id}>{s.label}</option>))}
          </select>
        </div>
      </div>

      <div>
        <Label htmlFor="subject">{t.subject}</Label>
        <input id="subject" name="subject" type="text" maxLength={300} className="field" autoComplete="off" />
      </div>

      <div>
        <Label htmlFor="message" hint={t.messageHint}>{t.message}</Label>
        <textarea
          id="message"
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          className="field"
          aria-invalid={state.error === "message" || undefined}
        />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label htmlFor="evidence_url">{t.evidenceUrl}</Label>
          <input id="evidence_url" name="evidence_url" type="url" inputMode="url" maxLength={1000} placeholder="https://" className="field" aria-invalid={state.error === "url" || undefined} />
        </div>
        <div>
          <Label htmlFor="evidence_note">{t.evidenceNote}</Label>
          <input id="evidence_note" name="evidence_note" type="text" maxLength={2000} className="field" />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label htmlFor="name">{t.name}</Label>
          <input id="name" name="name" type="text" maxLength={120} autoComplete="name" className="field" />
        </div>
        <div>
          <Label htmlFor="email">{t.email}</Label>
          <input id="email" name="email" type="email" maxLength={254} autoComplete="email" className="field" aria-invalid={state.error === "email" || undefined} />
        </div>
      </div>
      <p className="text-[0.86rem] text-ink-mute">{t.privacy}</p>

      <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending}>
        {pending ? t.sending : t.submit}
      </button>
    </form>
  );
}
