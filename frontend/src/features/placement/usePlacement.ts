import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { refreshProgress } from "@/features/progress/refreshProgress";
import { useRequest } from "@/features/session/useRequest";
import { placementError, type PlacementError } from "./errorMessage";

type Schema = components["schemas"];

/**
 * The "I already know some of this" test of one map. Nothing is sent before `start` or `submit`.
 * It lives in the map page, so a request goes on when the student returns to the map.
 */
export function usePlacement(goalId: string) {
  const client = useQueryClient();
  const { busy, send } = useRequest();
  const [test, setTest] = useState<Schema["PlacementView"]>();
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  // Questions are answered in order, so the list has no gaps.
  const [answers, setAnswers] = useState<number[]>([]);
  const [error, setError] = useState<PlacementError>();
  // Known only right after the submit: a test loaded later does not name them.
  const [unlocked, setUnlocked] = useState(0);
  const map = { queryKey: ["roadmap", goalId] };

  /** Shows the known changes at once, then asks the server for the whole state. */
  function refresh(done: string[] = [], open: string[] = []) {
    client.setQueryData<Schema["RoadmapResponse"]>(
      map.queryKey,
      (old) =>
        old && {
          ...old,
          skills: old.skills.map((skill) =>
            done.includes(skill.id)
              ? { ...skill, status: "done" }
              : open.includes(skill.id)
                ? { ...skill, status: "open" }
                : skill,
          ),
        },
    );
    void client.invalidateQueries(map);
    void client.invalidateQueries({ queryKey: ["today"] });
    void refreshProgress(client);
  }

  function start() {
    setReady(false);
    setError(undefined);
    void send(
      (signal) =>
        api.POST("/goals/{goal_id}/placement", {
          params: { path: { goal_id: goalId } },
          signal,
        }),
      (reply) => {
        const data = reply?.data;
        if (!data) {
          // Nothing to place: the map on the screen is older than the server's.
          if (reply?.response.status === 409) refresh();
          return setError(placementError("start", reply?.response));
        }
        // An unfinished test comes back with the same id: keep its answers.
        if (data.placement_id !== test?.placement_id) {
          setAnswers([]);
          setIndex(0);
        }
        setTest(data);
        setReady(true);
        // Another tab, or a submit whose reply was lost, may have changed the map.
        if (data.submitted) refresh(data.skipped_skill_ids);
      },
    );
  }

  function submit() {
    if (!test) return;
    setError(undefined);
    // If the student leaves the page now, the next visit must not trust the cached map.
    // A read started before submission could otherwise mark the old map fresh again.
    void client.cancelQueries(map);
    void client.invalidateQueries({ ...map, refetchType: "none" });
    void send(
      (signal) =>
        api.POST("/placements/{placement_id}/submit", {
          params: { path: { placement_id: test.placement_id } },
          body: { answers },
          signal,
        }),
      (reply) => {
        const data = reply?.data;
        if (!data) {
          // The answers may have been counted even though the reply was lost.
          if (
            !reply ||
            reply.response.status >= 500 ||
            reply.response.status === 409
          )
            refresh();
          return setError(placementError("submit", reply?.response));
        }
        setTest({
          ...test,
          submitted: true,
          skipped_skill_ids: data.skipped_skill_ids,
        });
        setUnlocked(data.unlocked_skill_ids.length);
        refresh(data.skipped_skill_ids, data.unlocked_skill_ids);
      },
    );
  }

  return {
    busy,
    /** Set once the questions have arrived. */
    test: ready ? test : undefined,
    /** The test is taken once, so it must not be offered again. */
    taken: test?.submitted ?? false,
    unlocked,
    index,
    choice: answers[index],
    error,
    start,
    submit,
    /** Loads the test again after an error that a second submit cannot fix. */
    restart() {
      setIndex(0);
      start();
    },
    choose(option: number) {
      const next = [...answers];
      next[index] = option;
      setAnswers(next);
    },
    go(to: number) {
      if (!error?.restart) setError(undefined);
      setIndex(to);
    },
    /** Forgets an old error when the student leaves the test, but not the answers. */
    leave() {
      if (!error?.restart) setError(undefined);
    },
  };
}

export type PlacementState = ReturnType<typeof usePlacement>;
