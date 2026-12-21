import { useEffect, useRef, useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { Feedback, type Question } from "./Feedback";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/features/lesson/errorMessage";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { refreshProgress } from "@/features/progress/refreshProgress";
import { withSessionRetry } from "@/features/session/useSession";

type Schema = components["schemas"];
type Props = {
  skillId: string;
  video: Schema["VideoDTO"];
  player: RefObject<PlayerHandle | null>;
  mapUrl: string;
  disabled: boolean;
  done: boolean;
  onPassed: () => void;
};

type Attempt = Omit<Schema["QuizResponse"], "questions"> & {
  questions: Question[];
};
export function Quiz({
  skillId,
  video,
  player,
  mapUrl,
  disabled,
  done,
  onPassed,
}: Props) {
  const client = useQueryClient();
  const [quiz, setQuiz] = useState<Attempt>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function run(action: "start" | "retry" | Schema["AnswerRequest"]) {
    if (disabled || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    setBusy(true);
    setError("");
    function fail(response: Response, detail: unknown) {
      if (response.status === 404 && detail === "quiz_not_found")
        setQuiz(undefined);
      setError(errorMessage(response, detail, "quiz"));
    }
    try {
      if (action === "retry" && quiz) {
        const result = await withSessionRetry(
          () =>
            api.POST("/quizzes/{quiz_id}/retry", {
              params: { path: { quiz_id: quiz.quiz_id } },
              signal,
            }),
          signal,
        );
        signal.throwIfAborted();
        if (result.data) {
          if (
            result.data.video_id === video.id ||
            result.data.questions.some((q) => q.answered)
          )
            return setQuiz(result.data);
          // Clearing the last answer lets the server replace an old video quiz.
          setQuiz(undefined);
        } else if (
          result.response.status !== 409 ||
          result.error?.detail !== "retry_not_allowed"
        )
          return fail(result.response, result.error?.detail);
        // Another tab may already have started the next attempt.
      }
      if (typeof action === "string") {
        const result = await withSessionRetry(
          () =>
            api.POST("/skills/{skill_id}/quiz", {
              params: { path: { skill_id: skillId } },
              signal,
            }),
          signal,
        );
        signal.throwIfAborted();
        if (!result.data) return fail(result.response, result.error?.detail);
        setQuiz(result.data);
        return;
      }
      if (!quiz) return;
      const { data, response, error } = await withSessionRetry(
        () =>
          api.POST("/quizzes/{quiz_id}/answer", {
            params: { path: { quiz_id: quiz.quiz_id } },
            body: action,
            signal,
          }),
        signal,
      );
      signal.throwIfAborted();
      if (!data) return fail(response, error?.detail);
      setQuiz({
        ...quiz,
        questions: quiz.questions.map((q) =>
          q.index === action.question_index
            ? {
                ...q,
                ...data,
                answered: true,
                choice_index: data.already_answered
                  ? null
                  : action.choice_index,
                result: data,
              }
            : q,
        ),
      });
      void refreshProgress(client);
    } catch {
      if (!signal.aborted) setError("Check your connection and try again.");
    } finally {
      if (!signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  const questions = quiz?.questions ?? [];
  const current = questions.find((q) => !q.answered);
  const score = questions.filter((q) => q.correct).length;
  const final = questions.find((q) => q.result?.quiz_complete)?.result;
  const passed = final?.passed ?? score >= Math.ceil(0.6 * questions.length);
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (
      !quiz ||
      current ||
      !passed ||
      done ||
      disabled ||
      reported.current === quiz.quiz_id
    )
      return;
    reported.current = quiz.quiz_id;
    void client.invalidateQueries({ queryKey: ["roadmap"] });
    onPassed();
  }, [quiz, current, passed, done, disabled, client, onPassed]);
  const unlocked = final?.unlocked_skill_ids.length ?? 0;
  return (
    <section className="space-y-4 border-t border-lilac pt-6">
      <h2 className="text-2xl font-bold">Quiz</h2>
      {!quiz ? (
        <Button disabled={busy || disabled} onClick={() => void run("start")}>
          Start quiz
        </Button>
      ) : (
        <>
          {quiz.video_id !== video.id && <p>From a previous video</p>}
          {questions
            .filter((q) => q.answered || q === current)
            .map((q) => (
              <fieldset
                key={q.index}
                disabled={!q.answered && (busy || disabled)}
                className="min-w-0 space-y-3"
              >
                <legend className="mb-3 font-semibold">
                  {q.index + 1}. <span dir="auto">{q.prompt}</span>
                </legend>
                {q.answered ? (
                  <Feedback
                    question={q}
                    video={video}
                    player={player}
                    sameVideo={quiz.video_id === video.id}
                  />
                ) : (
                  q.options.map((option, i) => (
                    <button
                      key={i}
                      className="block w-full rounded-action border border-lilac px-4 py-3 text-left hover:bg-lilac focus-visible:outline-brand disabled:opacity-60"
                      dir="auto"
                      onClick={() =>
                        void run({ question_index: q.index, choice_index: i })
                      }
                    >
                      {option}
                    </button>
                  ))
                )}
              </fieldset>
            ))}
          {!current && (
            <div className="space-y-3" role="status">
              <h3 className="text-xl font-bold">
                {passed ? "Passed" : "Failed"} · {score} of {questions.length}{" "}
                correct
              </h3>
              {!passed && (
                <Button
                  disabled={busy || disabled}
                  onClick={() => void run("retry")}
                >
                  Try again
                </Button>
              )}
              {unlocked > 0 && (
                <>
                  <p>
                    {unlocked} {unlocked === 1 ? "skill" : "skills"} unlocked
                  </p>
                  <Link
                    className="font-semibold text-brand underline"
                    to={mapUrl}
                  >
                    {mapUrl === "/" ? "Back home" : "Back to skill map"}
                  </Link>
                </>
              )}
            </div>
          )}
        </>
      )}
      {busy && (
        <p role="status">
          {quiz && current ? "Checking answer…" : "Loading quiz…"}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
