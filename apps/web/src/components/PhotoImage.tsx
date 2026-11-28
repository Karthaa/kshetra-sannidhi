"use client";

import { useEffect, useRef, useState } from "react";
import { ImageOff } from "lucide-react";

/**
 * The `<img>` for a licensed photograph. If the file cannot be loaded (the host is down, or it is
 * limiting requests), a quiet mark is shown in its place instead of the browser's broken-image icon.
 */
export function PhotoImage({ src, srcSet, sizes, alt, altLang, eager, className }: {
  src: string; srcSet?: string; sizes?: string; alt: string; altLang?: string; eager: boolean; className: string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  // A failure can happen before the page becomes interactive, when no error event is heard.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) {
    return (
      <span role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} lang={altLang} className="flex h-full w-full items-center justify-center bg-sunken text-ink-mute">
        <ImageOff size={22} strokeWidth={1.5} aria-hidden="true" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote, licensed photographs served by Wikimedia at fixed widths
    <img
      ref={ref}
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      lang={altLang}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
