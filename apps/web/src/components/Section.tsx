import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Dictionary } from "@/i18n";
import { ShareBar } from "./ShareBar";

export function SectionHeading({ title, lead, action, id, className = "" }: { title: string; lead?: string; action?: ReactNode; id?: string; className?: string }) {
  return (
    <div className={`mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 ${className}`}>
      <div className="measure">
        <h2 id={id} className="h-section">{title}</h2>
        {lead && <p className="mt-2.5 text-ink-soft">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

/** A quiet link that ends a section heading, such as "All records". */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex min-h-11 items-center gap-1 font-semibold text-brand no-underline">
      <span className="underline decoration-line-strong underline-offset-4 transition-colors duration-[var(--duration-fast)] group-hover:decoration-brand">{children}</span>
      <ChevronRight size={17} aria-hidden="true" className="transition-transform duration-[var(--duration-base)] ease-[var(--ease-out-soft)] group-hover:translate-x-0.5" />
    </Link>
  );
}

export interface Crumb {
  href: string;
  label: string;
}

export function Breadcrumbs({ items, label }: { items: Crumb[]; label: string }) {
  return (
    <nav aria-label={label} className="text-[0.9rem] text-ink-mute">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
        {items.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={14} aria-hidden="true" className="text-line-strong" />}
            <Link href={c.href} className="link-quiet inline-flex min-h-8 items-center">{c.label}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The opening of a page: one heading, a sentence, and whatever the page needs beside it. */
export function PageIntro({
  title, lead, kicker, crumbs, crumbsLabel, children, titleLang, sub,
}: {
  title: string;
  lead?: string;
  kicker?: string;
  crumbs?: Crumb[];
  crumbsLabel?: string;
  children?: ReactNode;
  titleLang?: string;
  /** The same title in the other language, set beneath the heading. */
  sub?: { text: string; lang: string };
}) {
  return (
    <div className="border-b border-line">
      <div className="container-page pb-10 pt-8 md:pb-12 md:pt-10">
        {crumbs && crumbs.length > 0 && <Breadcrumbs items={crumbs} label={crumbsLabel ?? "Breadcrumb"} />}
        <div className={`rule-accent ${crumbs?.length ? "mt-6" : ""}`} aria-hidden="true" />
        {kicker && <p className="kicker mt-5">{kicker}</p>}
        <h1 className={`h-page max-w-[22ch] ${kicker ? "mt-1.5" : "mt-5"}`} lang={titleLang}>{title}</h1>
        {sub && <p className="mt-2 font-display text-[1.25rem] text-ink-soft" lang={sub.lang}>{sub.text}</p>}
        {lead && <p className="measure mt-4 text-[1.06rem] text-ink-soft">{lead}</p>}
        {children}
      </div>
    </div>
  );
}

/** An honest empty or unavailable state. */
export function EmptyState({ title, body, children, icon }: { title: string; body?: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-dashed border-line-strong bg-sunken/50 px-6 py-12 text-center">
      {icon && <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-surface text-brand">{icon}</div>}
      <h2 className="h-sub">{title}</h2>
      {body && <p className="mx-auto mt-2 max-w-md text-ink-soft">{body}</p>}
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

/** A quiet "share this page" line for the foot of a page about one thing: a festival, a deity, a district. */
export function ShareRow({ title, url, dict, className = "" }: { title: string; url: string; dict: Dictionary; className?: string }) {
  return (
    <section aria-labelledby="share-this-page" className={`flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-6 ${className}`}>
      <h2 id="share-this-page" className="font-sans text-[0.95rem] font-semibold tracking-normal text-ink-mute">{dict.ui.share.title}</h2>
      <ShareBar title={title} url={url} labels={dict.ui.share} />
    </section>
  );
}
