"use client";

import { Check, Share2 } from "lucide-react";
import { useRef, useState } from "react";

/** Shares the page through the device's share sheet where there is one, and copies the link otherwise. */
export function ShareButton({ title, labels }: { title: string; labels: { share: string; copied: string; failed: string } }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function onClick() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
      } catch {
        // The reader closed the share sheet. Nothing to report.
      }
      return;
    }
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
    <button type="button" className="btn btn-secondary btn-sm" onClick={onClick}>
      {state === "copied" ? <Check size={17} aria-hidden="true" className="text-st-verified" /> : <Share2 size={17} aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? labels.copied : state === "failed" ? labels.failed : labels.share}</span>
    </button>
  );
}
