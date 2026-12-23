import { useState, type RefObject } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { ResultHeading } from "@/components/ui/result-heading";
import { AnswerForm } from "@/features/lesson/AnswerForm";
import { aiError, type AiError } from "@/features/lesson/aiError";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { useRequest } from "@/features/session/useRequest";
import { ExplainReview } from "./ExplainReview";

type Review = components["schemas"]["ExplainResponse"];
const verdicts: Record<Review["verdict"], string> = {
  solid: "Solid",
  partly: "Partly right",
  off: "Off track",
};

/** The student explains the skill, and the AI compares it with the video. */
export function Explain({
  skillId,
  videoId,
  player,
  disabled,
  draft,
  onDraft,
}: {
  skillId: string;
  videoId: string;
  player: RefObject<PlayerHandle | null>;
  disabled: boolean;
  /** Kept by the lesson, so the text outlasts a change of the video. */
  draft: string;
  onDraft(value: string): void;
}) {
  const { busy, send } = useRequest();
  const [result, setResult] = useState<Review>();
  const [error, setError] = useState<AiError>();

  function check(explanation: string) {
    setResult(undefined);
    setError(undefined);
    void send(
      (signal) =>
        api.POST("/skills/{skill_id}/explain", {
          params: { path: { skill_id: skillId } },
          body: { explanation },
          signal,
        }),
      (reply) => {
        const review = reply?.data;
        if (review) setResult(review);
        else
          setError(aiError("explain", reply?.response, reply?.error?.detail));
      },
    );
  }

  return (
    <section className="space-y-6 border-t border-line pt-8">
      <div>
        <h2 className="text-2xl tracking-tight">Explain it back</h2>
        <p className="mt-2 text-sm text-muted">
          Explain this skill in your own words. The AI compares your text with
          the video and shows what is missing.
        </p>
      </div>
      <AnswerForm
        label="Your explanation"
        min={40}
        max={2000}
        value={draft}
        onValue={(value) => {
          onDraft(value);
          setError(undefined);
        }}
        onSubmit={check}
        submitLabel="Check my explanation"
        submitVariant="secondary"
        busy={busy}
        busyText="Checking your explanation…"
        disabled={disabled}
        error={error}
      />
      {/* In the page before the review comes, so that its title is announced. */}
      <div aria-live="polite" className="empty:sr-only">
        {result && <ResultHeading>{verdicts[result.verdict]}</ResultHeading>}
      </div>
      {result && (
        <ExplainReview review={result} player={player} videoId={videoId} />
      )}
    </section>
  );
}
