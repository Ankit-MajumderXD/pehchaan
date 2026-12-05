"use client";

import { useEffect } from "react";

/** Pauses decorative background animation while the tab is hidden (saves battery). Renders nothing. */
export function MotionPause() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      if (document.hidden) root.dataset.motion = "paused";
      else delete root.dataset.motion;
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      delete root.dataset.motion;
    };
  }, []);
  return null;
}
