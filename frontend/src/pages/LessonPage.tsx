import { Quiz } from "@/features/quiz/Quiz";
import { useQueryClient } from "@tanstack/react-query";
import { youtubeId } from "@/lib/youtube";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { withSessionRetry } from "@/features/session/useSession";
import { VideoCredit } from "@/features/lesson/VideoCredit";
import {
  YouTubePlayer,
  type PlayerHandle,
} from "@/features/lesson/YouTubePlayer";
import { errorMessage } from "@/features/lesson/errorMessage";
import { Tutor } from "@/features/tutor/Tutor";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Action = "load" | "suggest" | { video_id: string };
export function LessonPage() {
  const { skillId = "" } = useParams();
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 wrap-anywhere">
      <Link to="/start" className="font-bold text-accent underline">
        Back home
      </Link>
      {uuid.test(skillId) ? (
        <Lesson key={skillId} id={skillId} />
      ) : (
        <h1 role="alert">Skill not found</h1>
      )}
    </main>
  );
}

function Lesson({ id }: { id: string }) {
  const client = useQueryClient();
  const [choosing, setChoosing] = useState(false);
  const [lesson, setLesson] =
    useState<components["schemas"]["LessonResponse"]>();
  const [videos, setVideos] = useState<components["schemas"]["VideoDTO"][]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<Action>();
  const pending = useRef<AbortController | null>(null);
  const player = useRef<PlayerHandle>(null);

  async function run(action: Action) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    const options = { params: { path: { skill_id: id } }, signal };
    setBusy(true);
    setError("");
    setRetry(undefined);
    function showError(response: Response, detail: unknown) {
      setError(errorMessage(response, detail));
      if (detail === "no_videos_available") {
        setVideos([]);
        setChoosing(false);
        return;
      }
      if (detail === "video_not_available") {
        const remaining = videos.filter(
          (video) => typeof action !== "object" || video.id !== action.video_id,
        );
        setVideos(remaining);
        if (!remaining.length) setRetry("suggest");
      } else if (
        ![404, 422].includes(response.status) &&
        detail !== "skill_locked" &&
        detail !== "retry_not_allowed"
      ) {
        setRetry(action);
      }
    }
    async function readLesson() {
      const result = await withSessionRetry(
        () => api.GET("/skills/{skill_id}/lesson", options),
        signal,
      );
      signal.throwIfAborted();
      if (result.data) {
        setLesson(result.data);
        setChoosing(false);
      }
      return result;
    }
    try {
      if (typeof action === "object") {
        const body = action;
        const result = await withSessionRetry(
          () => api.PUT("/skills/{skill_id}/video", { ...options, body }),
          signal,
        );
        signal.throwIfAborted();
        if (!result.data)
          return showError(result.response, result.error?.detail);
        // The server already uses the new video, even if the next GET fails.
        setLesson(undefined);
        setChoosing(false);
        action = "load";
      }
      if (action === "load") {
        const result = await readLesson();
        if (result.data) return;
        if (
          result.response.status !== 409 ||
          result.error?.detail !== "no_video_chosen"
        )
          return showError(result.response, result.error?.detail);
        action = "suggest";
      }
      const result = await withSessionRetry(
        () => api.POST("/skills/{skill_id}/videos/suggest", options),
        signal,
      );
      signal.throwIfAborted();
      if (!result.data) return showError(result.response, result.error?.detail);
      if (!result.data.videos.length) {
        setError("No videos for this skill yet");
        setChoosing(false);
        setVideos([]);
        return;
      }
      setVideos(result.data.videos);
      const switching = !!lesson;
      action = "load";
      const refreshed = await readLesson();
      if (!refreshed.data)
        return showError(refreshed.response, refreshed.error?.detail);
      setChoosing(switching);
    } catch {
      if (signal.aborted) return;
      setError("Check your connection and try again.");
      setRetry(action);
    } finally {
      if (!signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    void run("load");
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [id]);

  const map = client
    .getQueriesData<components["schemas"]["RoadmapResponse"]>({
      queryKey: ["roadmap"],
    })
    .find(([, data]) => data?.skills.some((skill) => skill.id === id));
  if (lesson?.skill_status === "locked") {
    return (
      <section>
        <h1>Finish the earlier skills first</h1>
        {map && (
          <Link className="font-bold underline" to={"/goals/" + map[0][1]}>
            Back to skill map
          </Link>
        )}
      </section>
    );
  }
  return (
    <>
      {lesson && (
        <section className="space-y-4">
          <h1 className="text-3xl font-bold">{lesson.skill_name}</h1>
          <p>{lesson.skill_description}</p>
          {youtubeId.test(lesson.video.youtube_id) && (
            <YouTubePlayer
              key={lesson.video.id}
              ref={player}
              videoId={lesson.video.youtube_id}
            />
          )}
          <h2 className="text-xl font-bold">{lesson.video.title}</h2>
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
      {busy && <p role="status">Loading lesson…</p>}
      {error && <p role="alert">{error}</p>}
      {retry && (
        <Button disabled={busy} onClick={() => void run(retry)}>
          Try again
        </Button>
      )}
      {choosing && !!videos.length && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Choose a video</h2>
          {videos.map((video) => (
            <article
              key={video.id}
              className="space-y-3 rounded-panel bg-surface p-6"
            >
              <h3 className="text-xl font-bold">{video.title}</h3>
              <VideoCredit video={video} />
              <p>{video.reason}</p>
              <Button
                disabled={busy || !youtubeId.test(video.youtube_id)}
                aria-label={"Choose " + video.title}
                onClick={() => void run({ video_id: video.id })}
              >
                Choose video
              </Button>
            </article>
          ))}
        </section>
      )}
      {lesson && (
        <>
          <Tutor
            key={lesson.video.id}
            skillId={id}
            videoId={lesson.video.youtube_id}
            player={player}
            disabled={busy || retry === "load"}
          />
          <Quiz
            done={lesson.skill_status === "done"}
            key={"quiz-" + lesson.video.id}
            skillId={id}
            video={lesson.video}
            player={player}
            disabled={busy || retry === "load"}
            mapUrl={map ? "/goals/" + map[0][1] : "/start"}
            onPassed={() => void run("load")}
          />
        </>
      )}
    </>
  );
}
