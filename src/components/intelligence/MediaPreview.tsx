"use client";

import { forwardRef, useEffect, useState } from "react";
import type { MediaKind } from "@/lib/media/validate";

type Props = {
  file: File;
  kind: MediaKind;
  /** Reports whether the browser can open the file, and its length in seconds. */
  onReady: (info: { ok: true; duration: number } | { ok: false }) => void;
};

/**
 * Plays a chosen file from a local blob URL. The URL is revoked when the file changes or the page closes,
 * so nothing outlives the session.
 */
export const MediaPreview = forwardRef<HTMLVideoElement & HTMLAudioElement, Props>(function MediaPreview({ file, kind, onReady }, ref) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    queueMicrotask(() => setUrl(u));
    return () => {
      URL.revokeObjectURL(u);
      setUrl(null);
    };
  }, [file]);

  if (!url) return <div className="aspect-video w-full rounded-[22px] bg-cream-deep" />;

  const common = {
    src: url,
    controls: true,
    preload: "metadata" as const,
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLMediaElement>) => onReady({ ok: true, duration: e.currentTarget.duration }),
    onError: () => onReady({ ok: false }),
  };

  return kind === "video" ? (
    <video ref={ref} {...common} playsInline className="aspect-video w-full rounded-[22px] bg-olive object-contain" />
  ) : (
    <audio ref={ref} {...common} className="w-full" />
  );
});
