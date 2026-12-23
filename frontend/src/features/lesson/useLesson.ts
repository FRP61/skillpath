import { useEffect, useRef, useState } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { withSessionRetry } from "@/features/session/useSession";
import { NO_VIDEOS, errorMessage } from "./errorMessage";

type Schema = components["schemas"];
type Action = "load" | "suggest" | { video_id: string };

/** Loads the lesson, asks for video suggestions and saves another video. */
export function useLesson(id: string) {
  const [choosing, setChoosing] = useState(false);
  const [lesson, setLesson] = useState<Schema["LessonResponse"]>();
  const [videos, setVideos] = useState<Schema["VideoDTO"][]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [retry, setRetry] = useState<Action>();
  const pending = useRef<AbortController | null>(null);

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

  return {
    lesson,
    videos,
    choosing,
    setChoosing,
    busy,
    error,
    missing,
    retry,
    run,
  };
}

export type LessonState = ReturnType<typeof useLesson>;
