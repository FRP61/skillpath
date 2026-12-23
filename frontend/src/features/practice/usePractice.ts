import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { aiError, type AiError } from "@/features/lesson/aiError";
import { refreshProgress } from "@/features/progress/refreshProgress";
import { useRequest } from "@/features/session/useRequest";

type Schema = components["schemas"];
export type AnswerKind = Schema["SubmitRequest"]["kind"];

/**
 * The practice of one skill. Nothing is sent before `start` or `submit` is called.
 * It lives in the lesson, so the task and the text outlast a change of the video.
 */
export function usePractice(skillId: string) {
  const client = useQueryClient();
  const { busy, send } = useRequest();
  const [task, setTask] = useState<Schema["HomeworkView"]>();
  const [kind, setKind] = useState<AnswerKind>("text");
  const [draft, setDraft] = useState("");
  const [review, setReview] = useState<Schema["ReviewResponse"]>();
  const [error, setError] = useState<AiError>();
  const [locked, setLocked] = useState(false);

  function start() {
    if (locked) return;
    setError(undefined);
    void send(
      (signal) =>
        api.POST("/skills/{skill_id}/homework", {
          params: { path: { skill_id: skillId } },
          signal,
        }),
      (reply) => {
        if (reply?.data) return setTask(reply.data);
        const detail = reply?.error?.detail;
        setLocked(detail === "skill_locked");
        setError(aiError("task", reply?.response, detail));
      },
    );
  }

  function submit(content: string) {
    if (!task) return;
    setReview(undefined);
    setError(undefined);
    void send(
      (signal) =>
        api.POST("/homework/{homework_id}/submit", {
          params: { path: { homework_id: task.id } },
          body: { kind, content },
          signal,
        }),
      (reply) => {
        const data = reply?.data;
        if (!data)
          return setError(
            aiError("review", reply?.response, reply?.error?.detail),
          );
        setReview(data);
        setTask({
          ...task,
          attempts: task.attempts + 1,
          practice_done: task.practice_done || data.passed,
        });
        // A lost first response can make the first visible pass worth zero XP.
        if (!data.passed || task.practice_done) return;
        void refreshProgress(client);
        const maps = client.getQueriesData<Schema["RoadmapResponse"]>({
          queryKey: ["roadmap"],
        });
        for (const [queryKey, map] of maps) {
          if (!map?.skills.some((skill) => skill.id === skillId)) continue;
          // A read started before the pass must not overwrite the badge.
          void client.cancelQueries({ queryKey });
          client.setQueryData(queryKey, {
            ...map,
            skills: map.skills.map((skill) =>
              skill.id === skillId ? { ...skill, practice_done: true } : skill,
            ),
          });
          void client.invalidateQueries({ queryKey });
        }
      },
    );
  }

  return {
    busy,
    task,
    kind,
    setKind,
    draft,
    setDraft(value: string) {
      setDraft(value);
      setError(undefined);
    },
    review,
    error,
    locked,
    start,
    submit,
  };
}

export type PracticeState = ReturnType<typeof usePractice>;
