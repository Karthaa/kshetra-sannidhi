"use client";

import { Check, Link2, MessageCircle, Share2 } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";

export interface ShareLabels {
  /** The device's own share sheet. */
  native: string;
  copy: string;
  copied: string;
  failed: string;
  whatsapp: string;
  /** Full name of the WhatsApp link for screen readers, including that it opens a new tab. */
  whatsappName: string;
}

const noop = () => () => {};

/**
 * Ways to pass a page on: the device's share sheet where it has one, a copy of the link,
 * and a WhatsApp link that also works in a browser with no app installed.
 *
 * Nothing is loaded from WhatsApp or anyone else, and nothing is sent until the reader chooses to.
 * `url` is the page's own address in the language being read, so the link shared is never a filtered view.
 */
export function ShareBar({ title, url, labels, className = "" }: { title: string; url: string; labels: ShareLabels; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Known only in the browser, so the button appears after the page has loaded there.
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);

  async function share() {
    try {
      await navigator.share({ title, url });
    } catch {
      // The reader closed the share sheet. Nothing to report.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2600);
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {canShare && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={share}>
          <Share2 size={17} aria-hidden="true" />
          {labels.native}
        </button>
      )}
      <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
        {state === "copied" ? <Check size={17} aria-hidden="true" className="text-st-verified" /> : <Link2 size={17} aria-hidden="true" />}
        <span aria-live="polite">{state === "copied" ? labels.copied : state === "failed" ? labels.failed : labels.copy}</span>
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-secondary btn-sm"
        aria-label={labels.whatsappName}
      >
        <MessageCircle size={17} aria-hidden="true" />
        <span lang="en">{labels.whatsapp}</span>
      </a>
    </div>
  );
}
