import { useState } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { useRequest } from "@/features/session/useRequest";
import { levelTestError, type LevelTestError } from "./errorMessage";

type Schema = components["schemas"];

/** The level test of one goal. Nothing is sent before `start` or `submit` is called. */
export function useLevelTest(goal: string) {
  const { busy, send, cancel } = useRequest();
  const [test, setTest] = useState<Schema["LevelTestView"]>();
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  // Questions are answered in order, so the list has no gaps.
  const [answers, setAnswers] = useState<number[]>([]);
  const [error, setError] = useState<LevelTestError>();
  const [result, setResult] = useState<Schema["LevelTestResult"]>();

  function start() {
    setReady(false);
    setError(undefined);
    setResult(undefined);
    void send(
      (signal) => api.POST("/level-tests", { body: { text: goal }, signal }),
      (reply) => {
        if (!reply?.data)
          return setError(levelTestError("start", reply?.response));
        // An unanswered test comes back with the same id: keep its answers.
        if (reply.data.test_id !== test?.test_id) {
          setAnswers([]);
          setIndex(0);
        }
        setTest(reply.data);
        setReady(true);
      },
    );
  }

  function submit() {
    if (!test) return;
    setError(undefined);
    void send(
      (signal) =>
        api.POST("/level-tests/{test_id}/submit", {
          params: { path: { test_id: test.test_id } },
          body: { answers },
          signal,
        }),
      (reply) => {
        if (reply?.data) setResult(reply.data);
        else setError(levelTestError("submit", reply?.response));
      },
    );
  }

  return {
    busy,
    /** Set once the questions have arrived. */
    questions: ready ? test?.questions : undefined,
    index,
    choice: answers[index],
    error,
    result,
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
    /** Drops the request in flight and the result, but not the answers. */
    cancel() {
      cancel();
      setError(undefined);
      setResult(undefined);
    },
  };
}

export type LevelTestState = ReturnType<typeof useLevelTest>;
