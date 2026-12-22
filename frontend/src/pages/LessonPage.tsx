import { Quiz } from "@/features/quiz/Quiz";
import { LockKeyhole } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { youtubeId } from "@/lib/youtube";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading, NotFound } from "@/components/ui/message";
import { withSessionRetry } from "@/features/session/useSession";
import {
  LessonHeader,
  backLink,
  type BackLink,
} from "@/features/lesson/LessonHeader";
import { VideoChoices } from "@/features/lesson/VideoChoices";
import { VideoCredit } from "@/features/lesson/VideoCredit";
import {
  YouTubePlayer,
  type PlayerHandle,
} from "@/features/lesson/YouTubePlayer";
import { NO_VIDEOS, errorMessage } from "@/features/lesson/errorMessage";
import { Tutor } from "@/features/tutor/Tutor";
import { usePageTitle } from "@/lib/usePageTitle";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Action = "load" | "suggest" | { video_id: string };
export function LessonPage() {
  const { skillId = "" } = useParams();
  return (
    <main className="mx-auto max-w-6xl px-6 pt-8 pb-12 wrap-anywhere">
      {uuid.test(skillId) ? (
        <Lesson key={skillId} id={skillId} />
      ) : (
        <SkillNotFound back={backLink()} />
      )}
    </main>
  );
}

function SkillNotFound({ back }: { back: BackLink }) {
  return (
    <>
      <LessonHeader back={back} />
      <NotFound title="Skill not found">
        Check the link. A skill opens only in the browser that created its map.
      </NotFound>
    </>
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
  const [missing, setMissing] = useState(false);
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
      if (!lesson && [404, 422].includes(response.status)) setMissing(true);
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
        setError(NO_VIDEOS);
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

  // The inactive roadmap can expire while the student watches the video.
  const [back] = useState(() => {
    const map = client
      .getQueriesData<components["schemas"]["RoadmapResponse"]>({
        queryKey: ["roadmap"],
      })
      .find(([, data]) => data?.skills.some((skill) => skill.id === id));
    return backLink(map && String(map[0][1]));
  });
  usePageTitle(lesson?.skill_name);
  if (missing) return <SkillNotFound back={back} />;
  if (lesson?.skill_status === "locked") {
    return (
      <>
        <LessonHeader back={back} />
        <h1 className="mt-8 text-3xl tracking-tight">
          Finish the earlier skills first
        </h1>
        <p className="mt-3 flex items-center gap-3 text-muted">
          <LockKeyhole
            aria-hidden="true"
            size={20}
            strokeWidth={1.75}
            className="shrink-0"
          />
          <span className="min-w-0">{lesson.skill_name}</span>
        </p>
      </>
    );
  }
  const blocked = busy || retry === "load";
  return (
    <>
      <LessonHeader back={back}>
        {lesson && <>{lesson.skill_name}</>}
      </LessonHeader>
      {lesson && (
        <p className="mt-2 max-w-3xl text-muted">{lesson.skill_description}</p>
      )}
      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* A column taller than the window scrolls inside itself. The negative
            margin and padding keep focus rings from being cut off. */}
        <div className="-m-2 min-w-0 space-y-6 p-2 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto lg:[scrollbar-color:var(--color-field)_transparent] lg:[scrollbar-width:thin]">
          {lesson && (
            <section className="space-y-4">
              {youtubeId.test(lesson.video.youtube_id) && (
                <YouTubePlayer
                  key={lesson.video.id}
                  ref={player}
                  videoId={lesson.video.youtube_id}
                />
              )}
              <h2 className="text-xl font-medium">{lesson.video.title}</h2>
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
        </div>
        {lesson && (
          <div className="min-w-0 space-y-10 border-t border-line pt-8 lg:border-t-0 lg:pt-0">
            <Tutor
              key={lesson.video.id}
              skillId={id}
              videoId={lesson.video.youtube_id}
              player={player}
              disabled={blocked}
            />
            <Quiz
              done={lesson.skill_status === "done"}
              key={"quiz-" + lesson.video.id}
              skillId={id}
              video={lesson.video}
              player={player}
              disabled={blocked}
              back={back}
              onPassed={() => void run("load")}
            />
          </div>
        )}
      </div>
    </>
  );
}
