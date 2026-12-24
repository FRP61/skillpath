import { useState } from "react";
import { api } from "@/api/client";
import { aiError, type AiError } from "@/features/lesson/aiError";
import { useRequest } from "@/features/session/useRequest";

/**
 * The flashcards of one skill, made by a click. It lives in the lesson, so a deck
 * that is ready or still being made outlasts a change of the video.
 */
export function useDeck(skillId: string) {
  const { busy, send } = useRequest();
  const [count, setCount] = useState<number>();
  const [error, setError] = useState<AiError>();
  const [locked, setLocked] = useState(false);

  function make() {
    if (busy || locked) return;
    setError(undefined);
    void send(
      (signal) =>
        api.POST("/skills/{skill_id}/cards", {
          params: { path: { skill_id: skillId } },
          signal,
        }),
      (reply) => {
        if (reply?.data) return setCount(reply.data.cards.length);
        const detail = reply?.error?.detail;
        setLocked(detail === "skill_locked" || reply?.response.status === 404);
        setError(aiError("cards", reply?.response, detail));
      },
    );
  }
  return { busy, count, error, locked, make };
}

export type DeckState = ReturnType<typeof useDeck>;
