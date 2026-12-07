"use client";

import { useState } from "react";
import { UploadMedia } from "./UploadMedia";
import { LiveCamera } from "./LiveCamera";
import { Camera, Upload } from "@/components/icons";

type Mode = "upload" | "camera";

export function MediaCheckApp() {
  const [mode, setMode] = useState<Mode>("upload");
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-5 pb-12 sm:px-8">
      <header className="animate-rise pt-2 text-center">
        <p className="eyebrow justify-center">Media Check</p>
        <h1 className="display mt-4 text-balance text-[42px] sm:text-[56px]">Check a video or recording.</h1>
        <p className="mx-auto mt-3 max-w-lg text-balance text-[20px] leading-relaxed text-olive-soft">
          Look for scam tactics in what is said or shown: payment demands, threats, fake official notices. Everything is checked on this device.
        </p>
      </header>

      <div role="tablist" aria-label="How to check" className="segmented grid-cols-2">
        {(
          [
            ["upload", "Upload media", Upload],
            ["camera", "Live camera", Camera],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`mtab-${id}`}
            aria-selected={mode === id}
            aria-controls={`mpanel-${id}`}
            data-testid={`mtab-${id}`}
            onClick={() => setMode(id)}
            className="segment flex items-center justify-center gap-2 text-[18px]"
          >
            <Icon size={19} />
            {label}
          </button>
        ))}
      </div>

      {/* Only the open mode is mounted: leaving the camera tab stops the camera and frees it. */}
      <div role="tabpanel" id={`mpanel-${mode}`} aria-labelledby={`mtab-${mode}`}>
        {mode === "upload" ? <UploadMedia /> : <LiveCamera />}
      </div>

      <p className="surface-quiet p-6 text-[16px] leading-relaxed text-olive-soft">
        Pehchaan cannot see or hear phone calls, WhatsApp calls or other apps. It only checks files you choose and what your camera sees
        while it is on. It is not a deepfake detector and does not identify people.
      </p>
    </div>
  );
}
