import { useEffect, useRef, useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Circle } from "lucide-react";
import { Feedback, optionStyles, type Question } from "./Feedback";
import { QuizResult } from "./QuizResult";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { cn } from "@/components/ui/utils";
import type { BackLink } from "@/features/lesson/LessonHeader";
import { errorMessage } from "@/features/lesson/errorMessage";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { refreshProgress } from "@/features/progress/refreshProgress";
import { withSessionRetry } from "@/features/session/useSession";

type Schema = components["schemas"];
type Props = {
  skillId: string;
  video: Schema["VideoDTO"];
  player: RefObject<PlayerHandle | null>;
  back: BackLink;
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
  back,
  disabled,
  done,
  onPassed,
}: Props) {
  const client = useQueryClient();
  const [quiz, setQuiz] = useState<Attempt>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function run(action: "start" | "retry" | Schema["AnswerRequest"]) {
    if (disabled || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    setBusy(true);
    setError("");
    setLocked(false);
    function fail(response: Response, detail: unknown) {
      if (response.status === 404 && detail === "quiz_not_found")
        setQuiz(undefined);
      setLocked(detail === "skill_locked");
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
  return (
    <section className="space-y-6 border-t border-line pt-8">
      <div>
        <h2 className="text-2xl tracking-tight">Quiz</h2>
        <p className="mt-2 text-sm text-muted">
          AI-generated quiz. It can contain mistakes.
        </p>
      </div>
      {!quiz ? (
        <Button disabled={busy || disabled} onClick={() => void run("start")}>
          Start quiz
        </Button>
      ) : (
        <>
          {quiz.video_id !== video.id && (
            <p className="text-sm text-muted">From a previous video</p>
          )}
          {questions
            .filter((q) => q.answered || q === current)
            .map((q) => (
              <fieldset
                key={q.index}
                disabled={!q.answered && (busy || disabled)}
                className="min-w-0 space-y-3 not-first-of-type:mt-10"
              >
                <legend className="mb-4 text-lg font-medium">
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
                      type="button"
                      className={cn(
                        optionStyles,
                        "cursor-pointer transition-colors not-disabled:hover:bg-surface disabled:cursor-default disabled:text-muted",
                      )}
                      dir="auto"
                      onClick={() =>
                        void run({ question_index: q.index, choice_index: i })
                      }
                    >
                      <Circle
                        aria-hidden="true"
                        size={24}
                        strokeWidth={1.75}
                        className="shrink-0 text-field"
                      />
                      {option}
                    </button>
                  ))
                )}
              </fieldset>
            ))}
          {!current && (
            <QuizResult
              questions={questions}
              passed={passed}
              score={score}
              unlocked={final?.unlocked_skill_ids.length ?? 0}
              back={back}
              disabled={busy || disabled}
              locked={locked}
              onRetry={() => void run("retry")}
            />
          )}
        </>
      )}
      {busy && (
        <Loading>
          {quiz && current ? "Checking answer…" : "Loading quiz…"}
        </Loading>
      )}
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </section>
  );
}
