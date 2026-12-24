import { useEffect, useRef, useState } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { commonError } from "@/features/goal/errorMessage";
import { useRequest } from "@/features/session/useRequest";
import { whenAwake } from "@/features/system/whenAwake";

type Queue = components["schemas"]["ReviewQueue"];
const noScore = { known: 0, total: 0 };

/**
 * One round of card review. The queue is read once per round and kept in the state,
 * so nothing changes the cards while the student is looking at them.
 */
export function useReview() {
  // A new session would own no cards, so a 401 is an answer here, not a problem to fix.
  const { busy, send } = useRequest({ newSession: false });
  /** Undefined while loading, null for a visitor without a session. */
  const [queue, setQueue] = useState<Queue | null>();
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [score, setScore] = useState(noScore);
  const [error, setError] = useState("");
  const [reloaded, setReloaded] = useState(false);
  // False only for the first card, so that opening the page does not take the focus.
  const [moved, setMoved] = useState(false);
  /** An answer without a reply: only the next queue tells whether it was saved. */
  const graded = useRef(new Set<string>());
  const unsure = useRef<{ id: string; known: boolean } | undefined>(undefined);

  function count(known: boolean) {
    setScore((old) => ({
      known: old.known + (known ? 1 : 0),
      total: old.total + 1,
    }));
  }

  function load() {
    setQueue(undefined);
    setFailed(false);
    setError("");
    void send(
      (signal) =>
        whenAwake((signal) => api.GET("/review/today", { signal }), signal),
      (reply) => {
        if (reply?.response.status === 401) return setQueue(null);
        const data = reply?.data;
        if (!data) return setFailed(true);
        const last = unsure.current;
        unsure.current = undefined;
        // A saved card is due in 12 hours at the earliest, so it has left the queue.
        if (last && !data.cards.some((card) => card.id === last.id)) {
          graded.current.add(last.id);
          count(last.known);
        }
        const cards = data.cards.filter((card) => !graded.current.has(card.id));
        setIndex(0);
        setShown(false);
        setQueue({
          cards,
          due_count: data.due_count - (data.cards.length - cards.length),
        });
      },
    );
  }
  useEffect(load, []);

  function answer(known: boolean) {
    const id = queue?.cards[index]?.id;
    if (!id || !shown || busy || graded.current.has(id)) return;
    setMoved(true);
    setError("");
    void send(
      (signal) =>
        api.POST("/review/{card_id}", {
          params: { path: { card_id: id } },
          body: { known },
          signal,
        }),
      (reply) => {
        if (reply?.data) {
          graded.current.add(id);
          count(known);
          setReloaded(false);
          setShown(false);
          return setIndex(index + 1);
        }
        const status = reply?.response.status;
        if (status === 401) return setQueue(null);
        // Refused before it was saved, so the student can press the button again.
        if (status && status < 500 && status !== 404 && !reply.response.ok)
          return setError(
            commonError(reply.response) ??
              "We couldn't save your answer. Please try again.",
          );
        // Never send it again blindly: each POST can move the card one more step.
        if (status !== 404) unsure.current = { id, known };
        setReloaded(true);
        load();
      },
    );
  }

  return {
    busy,
    queue,
    failed,
    index,
    shown,
    show: () => setShown(true),
    score,
    error,
    reloaded,
    moved,
    load,
    answer,
    nextRound() {
      setMoved(true);
      setReloaded(false);
      setScore(noScore);
      load();
    },
  };
}
