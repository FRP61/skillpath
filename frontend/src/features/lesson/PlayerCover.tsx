import { Play } from "lucide-react";
import { Brackets } from "@/components/ui/brackets";

/** Stands in for the player until the student asks for the video. It has no
    thumbnail on purpose: before Play nothing is requested from Google. */
export function PlayerCover({
  title,
  onPlay,
}: {
  title: string;
  onPlay(): void;
}) {
  return (
    <button
      type="button"
      aria-label={"Play video: " + title}
      onClick={onPlay}
      // The outline goes inside: the player box cuts off everything outside it.
      className="group grid size-full cursor-pointer place-content-center justify-items-center gap-5 rounded-panel -outline-offset-2"
    >
      <span className="relative p-5 sm:p-7">
        <span className="grid size-16 place-items-center rounded-full bg-accent text-on-accent transition-colors group-hover:bg-accent/90">
          <Play aria-hidden="true" size={26} fill="currentColor" />
        </span>
        <Brackets
          className="inset-0"
          cornerClassName="border-field sm:size-5"
        />
      </span>
      <span className="text-lg font-medium">Play video</span>
    </button>
  );
}
