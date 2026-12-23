import type { RefObject } from "react";
import { CircleCheck } from "lucide-react";
import type { components } from "@/api/schema";
import { TimeChip } from "@/features/lesson/TimeChip";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { timestamp, useVideoJump } from "@/features/lesson/useVideoJump";

export function ExplainReview({
  review,
  player,
  videoId,
}: {
  review: components["schemas"]["ExplainResponse"];
  player: RefObject<PlayerHandle | null>;
  videoId: string;
}) {
  const { jump, fallbackLink } = useVideoJump(player, videoId);
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">AI review. It can make mistakes.</p>
      {review.got_right.length > 0 && (
        <div>
          <h4 className="font-medium">What you got right</h4>
          <ul className="mt-3 space-y-3">
            {review.got_right.map((point, i) => (
              <li key={i} className="flex items-start gap-3">
                <CircleCheck
                  aria-hidden="true"
                  size={24}
                  strokeWidth={1.75}
                  className="shrink-0 text-accent"
                />
                <span dir="auto" className="min-w-0">
                  {point}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {review.gaps.length > 0 && (
        <div>
          <h4 className="font-medium">What is missing</h4>
          <ul className="mt-3 space-y-4">
            {review.gaps.map(({ point, start_seconds }, i) => (
              <li key={i} className="space-y-2">
                <p dir="auto">{point}</p>
                {start_seconds !== null && (
                  <TimeChip
                    seconds={start_seconds}
                    label={"Jump to " + timestamp(start_seconds) + ": " + point}
                    onJump={jump}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {fallbackLink}
      <div>
        <h4 className="font-medium">Next step</h4>
        <p dir="auto" className="mt-2">
          {review.next_step}
        </p>
      </div>
    </div>
  );
}
