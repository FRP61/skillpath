import { useEffect, useRef, useState, type RefObject } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/features/lesson/errorMessage";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { withSessionRetry } from "@/features/session/useSession";
import { TutorAnswer } from "./TutorAnswer";

const languages: NonNullable<components["schemas"]["AskTutor"]["language"]>[] =
  ["en", "uk", "ru", "es", "de", "fr", "pt", "pl", "tr", "zh", "hi", "ar"];
type Exchange = {
  question: string;
  response: components["schemas"]["TutorResponse"];
};

export function Tutor({
  skillId,
  videoId,
  player,
  disabled,
}: {
  skillId: string;
  videoId: string;
  player: RefObject<PlayerHandle | null>;
  disabled: boolean;
}) {
  const [history, setHistory] = useState<Exchange[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<{ message: string; retry: boolean }>();
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const question = draft.trim();
  const length = Array.from(question).length;
  const valid = length >= 3 && length <= 500;

  async function ask() {
    if (!valid || disabled || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    setBusy(true);
    setError(undefined);
    try {
      const locale = navigator.language.split("-")[0]?.toLowerCase();
      const language = languages.find((code) => code === locale) ?? "en";
      const { data, response, error } = await withSessionRetry(
        () =>
          api.POST("/skills/{skill_id}/tutor", {
            params: { path: { skill_id: skillId } },
            body: { question, language },
            signal,
          }),
        signal,
      );
      if (signal.aborted) return;
      if (!data) {
        setError({
          message: errorMessage(response, error?.detail, "tutor"),
          retry:
            ![401, 404, 422, 429].includes(response.status) &&
            !(response.status === 409 && error?.detail === "no_video_chosen"),
        });
        return;
      }
      setHistory((previous) => [...previous, { question, response: data }]);
      setDraft("");
    } catch {
      if (!signal.aborted)
        setError({
          message: "Check your connection and try again.",
          retry: true,
        });
    } finally {
      if (!signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <section className="space-y-4 border-t border-lilac pt-6">
      <h2 className="text-xl font-bold">Ask the tutor</h2>
      <div aria-live="polite" className="space-y-6">
        {history.map(({ question, response }, i) => (
          <article key={i} className="space-y-3">
            <p
              dir="auto"
              className="w-fit rounded-action bg-lilac px-4 py-3 whitespace-pre-wrap"
            >
              {question}
            </p>
            <TutorAnswer
              response={response}
              player={player}
              videoId={videoId}
            />
          </article>
        ))}
      </div>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void ask();
        }}
      >
        <label className="block font-semibold" htmlFor="question">
          Your question
        </label>
        <textarea
          id="question"
          aria-describedby="question-help"
          className="block w-full rounded-action border border-ink/40 p-4 focus:outline-brand"
          rows={3}
          value={draft}
          readOnly={busy}
          onChange={(event) => {
            setDraft(event.target.value);
            setError(undefined);
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              event.nativeEvent.keyCode !== 229
            ) {
              event.preventDefault();
              void ask();
            }
          }}
        />
        {error && <p role="alert">{error.message}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span id="question-help" className="text-sm tabular-nums">
            {length} characters (3–500) · Shift+Enter for a new line
          </span>
          <Button type="submit" disabled={!valid || busy || disabled}>
            {busy ? "Asking…" : error?.retry ? "Try again" : "Ask"}
          </Button>
        </div>
      </form>
    </section>
  );
}
