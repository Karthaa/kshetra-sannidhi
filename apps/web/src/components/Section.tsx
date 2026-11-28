import type { ReactNode } from "react";

export function SectionHeading({ title, lead, action, id }: { title: string; lead?: string; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h2 id={id} className="text-[1.7rem] md:text-[2rem]">{title}</h2>
        <div className="rule-brass mt-3" />
        {lead && <p className="mt-3 text-ink-soft">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageIntro({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: string; children?: ReactNode }) {
  return (
    <div className="border-b border-line bg-paper-deep/40">
      <div className="container-page py-10 md:py-14">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="h-page mt-2 max-w-3xl">{title}</h1>
        {lead && <p className="mt-4 max-w-2xl text-[1.05rem] text-ink-soft">{lead}</p>}
        {children}
      </div>
    </div>
  );
}
