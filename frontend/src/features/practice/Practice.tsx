import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { Radio } from "@/components/ui/radio";
import { AnswerForm } from "@/features/lesson/AnswerForm";
import { PracticeReview } from "./PracticeReview";
import { PracticeTask } from "./PracticeTask";
import type { AnswerKind, PracticeState } from "./usePractice";

const kinds: Record<AnswerKind, string> = { text: "Text", code: "Code" };

export function Practice({ practice }: { practice: PracticeState }) {
  const { busy, task, kind, review, error, locked } = practice;
  return (
    <section className="space-y-6 border-t border-line pt-8">
      <div>
        <h2 className="text-2xl tracking-tight">Practice</h2>
        <p className="mt-2 text-sm text-muted">
          {task
            ? "AI-generated task. It can contain mistakes."
            : "A short task on this skill. The AI reviews your answer, and the first pass earns XP."}
        </p>
      </div>
      {!task ? (
        <>
          {error && <ErrorMessage>{error.message}</ErrorMessage>}
          <Button
            variant="secondary"
            aria-disabled={busy || locked}
            onClick={practice.start}
          >
            {error?.retry ? "Try again" : "Get a practice task"}
          </Button>
          {busy && <Loading>Writing your task…</Loading>}
        </>
      ) : (
        <>
          <PracticeTask task={task} />
          <AnswerForm
            label="Your answer"
            min={20}
            max={4000}
            value={practice.draft}
            onValue={practice.setDraft}
            onSubmit={practice.submit}
            submitLabel="Submit for review"
            busy={busy}
            busyText="Reviewing your answer…"
            error={error}
            code={kind === "code"}
          >
            <fieldset disabled={busy} className="flex flex-wrap gap-x-10">
              <legend className="mb-1 text-muted">Answer type</legend>
              {(Object.keys(kinds) as AnswerKind[]).map((value) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-3"
                >
                  <Radio
                    name="answer-kind"
                    value={value}
                    checked={kind === value}
                    onChange={() => practice.setKind(value)}
                  />
                  {kinds[value]}
                </label>
              ))}
            </fieldset>
          </AnswerForm>
          <PracticeReview review={review} attempt={task.attempts} />
        </>
      )}
    </section>
  );
}
