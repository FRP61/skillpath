import { Play } from "lucide-react";
import { timestamp } from "./useVideoJump";

/** The one timecode button of the lesson: it plays that second of the video. */
export function TimeChip({
  seconds,
  label,
  onJump,
}: {
  seconds: number;
  /** Replaces the accessible name; it must still contain the time. */
  label?: string;
  onJump(seconds: number): void;
}) {
  const time = timestamp(seconds);
  return (
    <button
      type="button"
      lang="en"
      dir="ltr"
      data-slot="time-chip"
      aria-label={label}
      // The ::before area makes the 28px chip a 44px touch target.
      className="relative inline-flex min-h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-field px-2.5 align-middle font-mono text-sm whitespace-nowrap text-accent transition-colors before:absolute before:inset-x-0 before:-inset-y-2 hover:bg-surface"
      onClick={() => onJump(seconds)}
    >
      <Play aria-hidden="true" size={10} fill="currentColor" />
      <span className="sr-only">Jump to {time}</span>
      <span aria-hidden="true">{time}</span>
    </button>
  );
}
