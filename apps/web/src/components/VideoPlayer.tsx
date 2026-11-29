"use client";

import { Play } from "lucide-react";
import { useState } from "react";

/**
 * A YouTube video that loads only when the reader asks for it. Until then nothing is fetched
 * from YouTube. The player comes from YouTube's no-cookie address and does not start by itself.
 */
export function VideoPlayer({ videoId, labels }: { videoId: string; labels: { play: string; note: string; player: string } }) {
  const [open, setOpen] = useState(false);
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  if (!open) {
    return (
      <div className="mt-3">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
          <Play size={16} aria-hidden="true" />
          {labels.play}
        </button>
        <p className="mt-1.5 text-[0.84rem] text-ink-mute">{labels.note}</p>
      </div>
    );
  }
  return (
    <div className="mt-3 aspect-video w-full max-w-2xl overflow-hidden rounded-[var(--radius-card)] border border-line bg-sunken">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
        title={labels.player}
        className="size-full"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </div>
  );
}
