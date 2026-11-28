"use client";

import { Check, Copy } from "lucide-react";
import { useRef, useState } from "react";

/** Copies a short piece of text, such as a payment address, and says so. The text itself stays selectable beside it. */
export function CopyButton({ text, labels }: { text: string; labels: { copy: string; copied: string; failed: string; name: string } }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function onClick() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2600);
  }

  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={onClick} aria-label={state === "idle" ? labels.name : undefined}>
      {state === "copied" ? <Check size={16} aria-hidden="true" className="text-st-verified" /> : <Copy size={16} aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? labels.copied : state === "failed" ? labels.failed : labels.copy}</span>
    </button>
  );
}
