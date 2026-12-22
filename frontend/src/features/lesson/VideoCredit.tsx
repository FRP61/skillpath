import { youtubeId } from "@/lib/youtube";
import type { components } from "@/api/schema";

const link =
  "underline decoration-field underline-offset-4 transition-colors hover:decoration-text";

export function VideoCredit({
  video,
}: {
  video: components["schemas"]["VideoDTO"];
}) {
  let source: URL | undefined;
  try {
    source = new URL(video.source_url);
  } catch {
    /* Keep the credit as plain text. */
  }
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
      {source?.protocol === "https:" ? (
        <a
          className={link}
          href={source.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {video.source_name}
        </a>
      ) : (
        <span>{video.source_name}</span>
      )}
      <span>{video.licence}</span>
      {youtubeId.test(video.youtube_id) ? (
        <a
          className={link}
          href={
            "https://www.youtube.com/watch?v=" +
            encodeURIComponent(video.youtube_id)
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          Watch on YouTube
        </a>
      ) : (
        <span>This video can't be played</span>
      )}
    </p>
  );
}
