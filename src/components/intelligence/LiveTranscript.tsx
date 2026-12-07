"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Indicator } from "@/types/analysis";
import { TranscriptSegment, type SegmentView } from "./TranscriptSegment";
import { ArrowDown, Lock, X } from "@/components/icons";

type Props = {
  title: string;
  segments: readonly SegmentView[];
  /** Warning phrases to mark in committed and in-progress text. */
  committedIndicators: readonly Indicator[];
  partialIndicators: readonly Indicator[];
  live: boolean;
  showTimes?: boolean;
  emptyText?: string;
  onClear?: () => void;
  footnote?: ReactNode;
  /** Optional control in the card header, such as the language choice. */
  headerExtra?: ReactNode;
};

const NEAR_BOTTOM_PX = 48;

/**
 * Transcript in a fixed-height box, so new words never push the page around. It follows new words
 * only while the reader is at the bottom; scrolling up to read pauses that, with a "Jump to latest" button.
 */
export function LiveTranscript({
  title,
  segments,
  committedIndicators,
  partialIndicators,
  live,
  showTimes = true,
  emptyText = "Words will appear here as they are spoken.",
  onClear,
  footnote = "Speech-to-text can mishear words. Nothing is saved.",
  headerExtra,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const last = segments[segments.length - 1];
  const lastKey = last ? `${last.id}:${last.text.length}` : "";

  useEffect(() => {
    const el = boxRef.current;
    if (el && following) el.scrollTop = el.scrollHeight;
  }, [lastKey, following]);

  function onScroll() {
    const el = boxRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (atBottom !== following) setFollowing(atBottom);
  }

  return (
    <section aria-labelledby="transcript-title" className="surface relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-4 sm:px-6">
        <h2 id="transcript-title" className="text-[15px] font-semibold uppercase tracking-[0.12em] text-sage-ink">
          {title}
        </h2>
        {headerExtra}
      </div>
      {(live || (onClear && segments.length > 0)) && (
      <div className="flex items-center justify-end gap-3 px-5 sm:px-6">
          {live && (
            <span className="inline-flex items-center gap-2 text-[15px] font-medium text-sage-ink">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-sage-500 motion-safe:animate-breathe" />
              Live
            </span>
          )}
          {onClear && segments.length > 0 && (
            <button type="button" onClick={onClear} data-testid="clear-transcript" className="inline-flex min-h-12 items-center gap-1.5 rounded-full px-3 text-[15px] font-medium text-olive-soft hover:bg-cream hover:text-olive">
              <X size={15} />
              Clear transcript
            </button>
          )}
      </div>
      )}
      <div
        ref={boxRef}
        onScroll={onScroll}
        data-testid="transcript"
        tabIndex={0}
        aria-label={title}
        className="h-60 overflow-y-auto px-5 pb-4 text-[21px] leading-[1.6] text-olive sm:px-6"
      >
        {segments.length === 0 ? (
          <p className="pt-1 text-olive-mute">{emptyText}</p>
        ) : (
          segments.map((s) => (
            <TranscriptSegment
              key={s.id}
              segment={s}
              showTime={showTimes}
              indicators={s.state === "partial" ? partialIndicators : committedIndicators}
            />
          ))
        )}
      </div>
      {!following && segments.length > 0 && (
        <button
          type="button"
          onClick={() => setFollowing(true)}
          className="absolute bottom-16 left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center gap-1.5 rounded-full bg-olive px-4 text-[15px] font-medium text-paper shadow-[var(--shadow-lift)]"
        >
          <ArrowDown size={15} />
          Jump to latest
        </button>
      )}
      <p className="flex items-center gap-2 border-t border-line px-5 py-3 text-[15px] text-olive-soft sm:px-6">
        <Lock size={15} className="shrink-0" />
        {footnote}
      </p>
    </section>
  );
}
