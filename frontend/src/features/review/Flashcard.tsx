import { useLayoutEffect, useRef } from "react";
import { Brackets } from "@/components/ui/brackets";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { StepHeading } from "@/components/ui/step-heading";

/** One card: the question, then the answer and the student's own verdict. Needs a key per card. */
export function Flashcard({
  card,
  position,
  shown,
  onShow,
  onAnswer,
  busy = false,
  error,
  focus = false,
}: {
  card: { front: string; back: string; skill_name: string };
  /** For example "Card 1 of 8". */
  position: string;
  shown: boolean;
  onShow(): void;
  onAnswer(known: boolean): void;
  busy?: boolean;
  error?: string;
  /** Take the focus when the card appears. */
  focus?: boolean;
}) {
  const answer = useRef<HTMLParagraphElement>(null);
  // On the text, not on a button: a held Enter key must not grade the card.
  useLayoutEffect(() => {
    if (shown) answer.current?.focus();
  }, [shown]);
  return (
    <section className="max-w-3xl space-y-6">
      <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-muted">
        <p dir="auto" className="min-w-0 wrap-anywhere">
          {card.skill_name}
        </p>
        <p className="tabular-nums">{position}</p>
      </div>
      <div className="relative flex min-h-80 flex-col justify-between gap-8 p-6 sm:p-10">
        <Brackets className="inset-0" />
        <StepHeading
          focus={focus}
          dir="auto"
          className="text-2xl leading-snug sm:text-3xl sm:leading-snug"
        >
          {card.front}
        </StepHeading>
        {/* The verdict buttons are outside this box, so the second click of a
            double click on "Show answer" cannot land on one of them. */}
        {shown ? (
          <p
            ref={answer}
            tabIndex={-1}
            dir="auto"
            className="border-t border-line pt-6 text-lg leading-8 whitespace-pre-wrap wrap-anywhere outline-hidden"
          >
            {card.back}
          </p>
        ) : (
          <Button className="self-start" onClick={onShow}>
            Show answer
          </Button>
        )}
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {shown && (
        <div className="flex flex-wrap items-center gap-3">
          <Button aria-disabled={busy} onClick={() => onAnswer(true)}>
            I knew it
          </Button>
          <Button
            variant="secondary"
            aria-disabled={busy}
            onClick={() => onAnswer(false)}
          >
            I didn't know
          </Button>
          {busy && <Loading>Saving…</Loading>}
        </div>
      )}
      <p className="text-sm text-muted">
        AI-generated card. It can contain mistakes.
      </p>
    </section>
  );
}
