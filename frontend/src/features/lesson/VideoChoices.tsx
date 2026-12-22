import { useLayoutEffect, useRef } from "react";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { youtubeId } from "@/lib/youtube";
import { VideoCredit } from "./VideoCredit";

export function VideoChoices({
  videos,
  disabled,
  onChoose,
}: {
  videos: components["schemas"]["VideoDTO"][];
  disabled: boolean;
  onChoose(videoId: string): void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The button that opened the list is gone, so focus would be lost with it.
  useLayoutEffect(() => heading.current?.focus(), []);
  return (
    <section className="border-t border-line pt-6">
      <h2
        ref={heading}
        tabIndex={-1}
        className="scroll-mt-6 text-2xl tracking-tight outline-none"
      >
        Choose a video
      </h2>
      <ul className="divide-y divide-line">
        {videos.map((video) => (
          <li key={video.id} className="space-y-3 py-6 last:pb-0">
            <h3 className="text-lg font-medium">{video.title}</h3>
            {video.reason && <p className="text-muted">{video.reason}</p>}
            <VideoCredit video={video} />
            <Button
              variant="secondary"
              disabled={disabled || !youtubeId.test(video.youtube_id)}
              aria-label={"Choose " + video.title}
              onClick={() => onChoose(video.id)}
            >
              Choose video
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
