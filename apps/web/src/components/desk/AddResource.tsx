"use client";

import { Plus, Search, X } from "lucide-react";
import { useId, useState } from "react";
import { deskRecordSearch, deskResourceAdd } from "@/app/[lang]/desk/actions";
import type { Locale } from "@/i18n/config";
import type { DeskStrings } from "@/i18n/desk";
import {
  CONTENT_SEEN, MAX_LINKED_RECORDS, PUBLISHER_TYPES, RESOURCE_KINDS, RESOURCE_LANGUAGES, RESOURCE_NATURES, RESOURCE_TOPICS, detectProvider, readNewResource,
} from "@/lib/desk/rules";
import type { AddResourceResult, RecordMatch } from "@/lib/desk/types";
import { siteName } from "@/lib/format";
import { alertBox, label, noteBox } from "./parts";

const hint = "mt-0.5 block text-[0.86rem] font-normal text-ink-mute";
const LANGUAGE_NAMES: Record<string, { en: string; ml: string }> = {
  ml: { en: "Malayalam", ml: "മലയാളം" },
  en: { en: "English", ml: "ഇംഗ്ലീഷ്" },
  sa: { en: "Sanskrit", ml: "സംസ്കൃതം" },
  ta: { en: "Tamil", ml: "തമിഴ്" },
  hi: { en: "Hindi", ml: "ഹിന്ദി" },
  kn: { en: "Kannada", ml: "കന്നഡ" },
};

type Linked = RecordMatch & { relevance: "main_subject" | "covers_in_part" };

/**
 * Adding an outside resource to the waiting list. What is typed is checked here with the same
 * rules the server uses, and the database checks it again. Nothing added here is shown to readers
 * until an editor approves it.
 */
export function AddResource({ locale, t, onAdded, onSignedOut }: { locale: Locale; t: DeskStrings; onAdded: (message: string, complete: boolean) => void; onSignedOut: (sessionEnded: boolean) => void }) {
  const a = t.resources.add;
  const r = t.resources;
  const id = useId();
  const [form, setForm] = useState({
    url: "", kind: "video" as string, title: "", titleLanguage: "" as "" | "en" | "ml", creatorName: "", creatorUrl: "", publisherName: "",
    publisherType: "unknown" as string, published: "", duration: "", nature: "unclassified" as string, licence: "", embed: "unknown" as "unknown" | "yes" | "no",
    restricted: false, contentSeen: "not_recorded" as string, claimsToCheck: "", rightsNote: "", sensitivityNote: "", researchNotes: "",
  });
  const [languages, setLanguages] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [linked, setLinked] = useState<Linked[]>([]);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<RecordMatch[] | null>(null);
  const [finding, setFinding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof a.errors | null>(null);
  const [partial, setPartial] = useState<string | null>(null);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });
  const toggle = (list: string[], setList: (next: string[]) => void, value: string) => setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  const provider = form.url.trim() ? detectProvider(form.url.trim()).provider : null;

  async function find() {
    setFinding(true);
    try {
      const result = await deskRecordSearch(query);
      if (result.ok) setMatches(result.matches);
      else if (result.error === "signed_out") onSignedOut(true);
      else setProblem("unavailable");
    } catch {
      setProblem("unavailable");
    }
    setFinding(false);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const input = {
      ...form,
      titleLanguage: form.titleLanguage || null,
      embedAllowed: form.embed === "unknown" ? null : form.embed === "yes",
      languageCodes: languages,
      topics,
      sites: linked.map((l) => ({ id: l.id, relevance: l.relevance })),
    };
    const read = readNewResource(input);
    if (!read.ok) {
      setProblem(read.problem);
      return;
    }
    setBusy(true);
    setProblem(null);
    setPartial(null);
    let result: AddResourceResult;
    try {
      result = await deskResourceAdd(input);
    } catch {
      result = { ok: false, error: "unavailable" };
    }
    setBusy(false);
    if (!result.ok) {
      if (result.error === "signed_out") onSignedOut(true);
      else setProblem(result.error);
      return;
    }
    if (result.missing) {
      // The resource is in the queue; say plainly which part is missing, and keep the form as typed.
      setPartial(result.missing === "links" ? a.missingLinks : a.missingNotes);
      onAdded(a.done, false);
      return;
    }
    onAdded(`${a.done}: ${form.title.trim()}`, true);
  }

  return (
    <details className="mt-6 rounded-[var(--radius-card)] border border-line px-4 py-3 sm:px-5">
      <summary className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <Plus size={18} aria-hidden="true" />
        {a.open}
      </summary>
      <form onSubmit={submit} className="mt-3 max-w-2xl space-y-5 pb-3" noValidate aria-label={a.open}>
        <p className="text-ink-soft">{a.lead}</p>

        <div>
          <label htmlFor={`${id}-url`} className={label}>{a.url}<span className={hint}>{a.urlHint}</span></label>
          <input id={`${id}-url`} type="url" inputMode="url" required maxLength={1000} className="field" value={form.url} onChange={set("url")} aria-invalid={problem === "url" || undefined} lang="en" />
          {provider && <p className="mt-1 text-[0.86rem] text-ink-mute">{r.facts.source}: {r.providers[provider]}</p>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-kind`} className={label}>{a.kind}</label>
            <select id={`${id}-kind`} className="field" value={form.kind} onChange={set("kind")}>
              {RESOURCE_KINDS.map((k) => (<option key={k} value={k}>{r.kinds[k]}</option>))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-nature`} className={label}>{a.nature}</label>
            <select id={`${id}-nature`} className="field" value={form.nature} onChange={set("nature")}>
              {RESOURCE_NATURES.map((k) => (<option key={k} value={k}>{r.natures[k]}</option>))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-title`} className={label}>{a.title}</label>
          <input id={`${id}-title`} required maxLength={300} className="field" value={form.title} onChange={set("title")} aria-invalid={problem === "title" || undefined} lang={form.titleLanguage || undefined} />
        </div>
        <div>
          <label htmlFor={`${id}-tl`} className={label}>{a.titleLanguage}</label>
          <select id={`${id}-tl`} className="field" value={form.titleLanguage} onChange={set("titleLanguage")}>
            <option value="">{a.titleLanguages.none}</option>
            <option value="en">{a.titleLanguages.en}</option>
            <option value="ml">{a.titleLanguages.ml}</option>
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-cn`} className={label}>{a.creatorName}</label>
            <input id={`${id}-cn`} maxLength={200} className="field" value={form.creatorName} onChange={set("creatorName")} />
          </div>
          <div>
            <label htmlFor={`${id}-cu`} className={label}>{a.creatorUrl}</label>
            <input id={`${id}-cu`} type="url" inputMode="url" maxLength={1000} className="field" value={form.creatorUrl} onChange={set("creatorUrl")} lang="en" />
          </div>
          <div>
            <label htmlFor={`${id}-pn`} className={label}>{a.publisherName}</label>
            <input id={`${id}-pn`} maxLength={200} className="field" value={form.publisherName} onChange={set("publisherName")} />
          </div>
          <div>
            <label htmlFor={`${id}-pt`} className={label}>{a.publisherType}</label>
            <select id={`${id}-pt`} className="field" value={form.publisherType} onChange={set("publisherType")}>
              {PUBLISHER_TYPES.map((k) => (<option key={k} value={k}>{r.publisherTypes[k]}</option>))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-pd`} className={label}>{a.published}<span className={hint}>{a.publishedHint}</span></label>
            <input id={`${id}-pd`} maxLength={10} inputMode="numeric" className="field" value={form.published} onChange={set("published")} aria-invalid={problem === "date" || undefined} lang="en" />
          </div>
          <div>
            <label htmlFor={`${id}-du`} className={label}>{a.duration}<span className={hint}>{a.durationHint}</span></label>
            <input id={`${id}-du`} maxLength={10} inputMode="numeric" className="field" value={form.duration} onChange={set("duration")} aria-invalid={problem === "duration" || undefined} lang="en" />
          </div>
        </div>

        <fieldset>
          <legend className={label}>{a.languages}</legend>
          <div className="flex flex-wrap gap-x-5">
            {RESOURCE_LANGUAGES.map((c) => (
              <label key={c} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-5 accent-[var(--color-brand)]" checked={languages.includes(c)} onChange={() => toggle(languages, setLanguages, c)} />
                {LANGUAGE_NAMES[c][locale]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={label}>{a.topics}</legend>
          <div className="grid gap-x-5 sm:grid-cols-2">
            {RESOURCE_TOPICS.map((c) => (
              <label key={c} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-5 accent-[var(--color-brand)]" checked={topics.includes(c)} onChange={() => toggle(topics, setTopics, c)} />
                {r.topicNames[c]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-li`} className={label}>{a.licence}</label>
            <input id={`${id}-li`} maxLength={200} className="field" value={form.licence} onChange={set("licence")} />
          </div>
          <div>
            <label htmlFor={`${id}-em`} className={label}>{a.embed}</label>
            <select id={`${id}-em`} className="field" value={form.embed} onChange={set("embed")}>
              <option value="unknown">{a.embedChoices.unknown}</option>
              <option value="yes">{a.embedChoices.yes}</option>
              <option value="no">{a.embedChoices.no}</option>
            </select>
          </div>
        </div>

        <fieldset aria-describedby={`${id}-rh`}>
          <legend className={label}>{a.records}</legend>
          <p id={`${id}-rh`} className="-mt-1 mb-2 text-[0.86rem] text-ink-mute">{a.recordsHint}</p>
          {linked.length > 0 && (
            <ul className="mb-3 space-y-2">
              {linked.map((l) => {
                const name = siteName({ name_en: l.nameEn, name_ml: l.nameMl }, locale);
                return (
                  <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-control)] bg-sunken px-3 py-2">
                    <span className="min-w-0 flex-1 font-semibold" lang={name.lang}>{name.text}</span>
                    <select
                      aria-label={`${name.text}: ${a.records}`}
                      className="field w-auto py-1.5"
                      value={l.relevance}
                      onChange={(e) => setLinked(linked.map((x) => (x.id === l.id ? { ...x, relevance: e.target.value as Linked["relevance"] } : x)))}
                    >
                      <option value="main_subject">{a.relevance.main_subject}</option>
                      <option value="covers_in_part">{a.relevance.covers_in_part}</option>
                    </select>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLinked(linked.filter((x) => x.id !== l.id))}>
                      <X size={16} aria-hidden="true" />
                      {a.remove}
                      <span className="sr-only">: {name.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <input
              aria-label={a.find}
              className="field min-w-0 flex-1 basis-56"
              value={query}
              maxLength={60}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void find();
                }
              }}
            />
            <button type="button" className="btn btn-secondary" onClick={find} disabled={finding || query.trim().length < 2} aria-busy={finding}>
              <Search size={16} aria-hidden="true" />
              {finding ? a.finding : a.find}
            </button>
          </div>
          {matches && (
            <div role="status" className="mt-2">
              {matches.length === 0 ? (
                <p className="text-ink-soft">{a.noMatches}</p>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {matches.map((m) => {
                    const name = siteName({ name_en: m.nameEn, name_ml: m.nameMl }, locale);
                    const chosen = linked.some((l) => l.id === m.id);
                    return (
                      <li key={m.id} className="flex flex-wrap items-center gap-x-3 py-1.5">
                        <span className="min-w-0 flex-1">
                          <span lang={name.lang}>{name.text}</span>
                          {m.district && <span className="text-ink-mute" lang="en">, {m.district}</span>}
                          {!m.isPublic && <span className="text-ink-mute"> ({a.hidden})</span>}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={chosen || linked.length >= MAX_LINKED_RECORDS}
                          onClick={() => setLinked([...linked, { ...m, relevance: "main_subject" }])}
                        >
                          {a.addRecord}
                          <span className="sr-only">: {name.text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </fieldset>

        <div>
          <label htmlFor={`${id}-seen`} className={label}>{a.seen}</label>
          <select id={`${id}-seen`} className="field" value={form.contentSeen} onChange={set("contentSeen")}>
            {CONTENT_SEEN.map((k) => (<option key={k} value={k}>{r.contentSeen[k]}</option>))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-cl`} className={label}>{a.claims}<span className={hint}>{a.claimsHint}</span></label>
          <textarea id={`${id}-cl`} rows={3} maxLength={4000} className="field" value={form.claimsToCheck} onChange={set("claimsToCheck")} />
        </div>
        <div>
          <label htmlFor={`${id}-ri`} className={label}>{a.rights}</label>
          <textarea id={`${id}-ri`} rows={2} maxLength={1000} className="field" value={form.rightsNote} onChange={set("rightsNote")} />
        </div>

        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--color-brand)]" checked={form.restricted} onChange={(e) => setForm({ ...form, restricted: e.target.checked })} aria-describedby={`${id}-rs`} />
          <span>
            {a.restricted}
            <span id={`${id}-rs`} className={hint}>{a.restrictedHint}</span>
          </span>
        </label>
        <div>
          <label htmlFor={`${id}-sn`} className={label}>{a.sensitivityLabel}</label>
          <textarea id={`${id}-sn`} rows={2} maxLength={1000} className="field" value={form.sensitivityNote} onChange={set("sensitivityNote")} aria-invalid={problem === "sensitivity_note" || undefined} />
        </div>
        <div>
          <label htmlFor={`${id}-rn`} className={label}>{a.notes}</label>
          <textarea id={`${id}-rn`} rows={3} maxLength={4000} className="field" value={form.researchNotes} onChange={set("researchNotes")} />
        </div>

        {problem && <p role="alert" className={alertBox}>{a.errors[problem]}</p>}
        {partial && <p role="alert" className={noteBox}>{partial}</p>}
        <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
          {busy ? a.sending : a.submit}
        </button>
      </form>
    </details>
  );
}
