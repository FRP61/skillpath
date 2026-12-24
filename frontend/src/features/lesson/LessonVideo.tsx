import type { ReactNode, RefObject } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { youtubeId } from "@/lib/youtube";
import { NO_VIDEOS } from "./errorMessage";
import type { LessonState } from "./useLesson";
import { VideoChoices } from "./VideoChoices";
import { VideoCredit } from "./VideoCredit";
import { YouTubePlayer, type PlayerHandle } from "./YouTubePlayer";

/**
 * The video column: player, credit, video choice and the lesson's own errors.
 * The children come last, close to the player for their timecodes.
 */
export function LessonVideo({
  state: { lesson, videos, choosing, setChoosing, busy, error, retry, run },
  player,
  children,
}: {
  state: LessonState;
  player: RefObject<PlayerHandle | null>;
  children?: ReactNode;
}) {
  // A column taller than the window scrolls inside itself. The negative
  // margin and padding keep focus rings from being cut off.
  return (
    <div className="-m-2 min-w-0 space-y-6 p-2 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto lg:[scrollbar-color:var(--color-field)_transparent] lg:[scrollbar-width:thin]">
      {lesson && (
        <section className="space-y-4">
          {youtubeId.test(lesson.video.youtube_id) && (
            <YouTubePlayer
              key={lesson.video.id}
              ref={player}
              videoId={lesson.video.youtube_id}
              title={lesson.video.title}
            />
          )}
          <h2 className="text-xl font-medium">{lesson.video.title}</h2>
          {lesson.video.reason && (
            <p className="text-muted">{lesson.video.reason}</p>
          )}
          <VideoCredit video={lesson.video} />
          {!choosing && !retry && !error && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                videos.length ? setChoosing(true) : void run("suggest")
              }
            >
              Choose another video
            </Button>
          )}
        </section>
      )}
      {busy && <Loading>Loading lesson…</Loading>}
      {error === NO_VIDEOS ? (
        <p role="status" className="text-muted">
          {error}
        </p>
      ) : (
        error && <ErrorMessage>{error}</ErrorMessage>
      )}
      {retry && (
        <Button
          variant={lesson ? "secondary" : "primary"}
          disabled={busy}
          onClick={() => void run(retry)}
        >
          Try again
        </Button>
      )}
      {choosing && !!videos.length && (
        <VideoChoices
          videos={videos}
          disabled={busy}
          onChoose={(video_id) => void run({ video_id })}
        />
      )}
      {children}
    </div>
  );
}
