"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const TEXT = {
  en: { title: "Something went wrong", body: "We could not load this page. Please try again in a moment.", retry: "Try again" },
  ml: { title: "എന്തോ പിശക് സംഭവിച്ചു", body: "ഈ പേജ് ലഭ്യമാക്കാനായില്ല. അല്പസമയത്തിനു ശേഷം വീണ്ടും ശ്രമിക്കുക.", retry: "വീണ്ടും ശ്രമിക്കുക" },
};

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const pathname = usePathname() ?? "";
  const t = pathname.startsWith("/ml") ? TEXT.ml : TEXT.en;
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-page grid place-items-center py-24 text-center" role="alert">
      <h1 className="text-[2rem]">{t.title}</h1>
      <p className="mt-3 max-w-md text-ink-soft">{t.body}</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-7">{t.retry}</button>
    </div>
  );
}
