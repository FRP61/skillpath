import { CircleCheck, CircleX } from "lucide-react";
import type { components } from "@/api/schema";
import { ResultHeading } from "@/components/ui/result-heading";

/** The AI review. `attempt` tells one review from the next. */
export function PracticeReview({
  review,
  attempt,
}: {
  review?: components["schemas"]["ReviewResponse"];
  attempt: number;
}) {
  const met = review?.criteria.filter((c) => c.met).length;
  return (
    <>
      {/* In the page before the review comes, so that its title is announced. */}
      <div aria-live="polite" className="empty:sr-only">
        {review && (
          <ResultHeading key={attempt}>
            {review.passed ? "Passed" : "Not passed yet"} · {met} of{" "}
            {review.criteria.length} criteria met
          </ResultHeading>
        )}
      </div>
      {review && (
        <div className="space-y-5">
          {review.xp_earned > 0 && (
            <p className="text-lg tabular-nums">+{review.xp_earned} XP</p>
          )}
          <p className="text-sm text-muted">AI review. It can make mistakes.</p>
          <ul aria-label="Review by criterion" className="space-y-4">
            {review.criteria.map((c, i) => {
              const Icon = c.met ? CircleCheck : CircleX;
              return (
                <li key={i} className="flex items-start gap-3">
                  <Icon
                    aria-hidden="true"
                    size={24}
                    strokeWidth={1.75}
                    className={
                      c.met ? "shrink-0 text-accent" : "shrink-0 text-danger"
                    }
                  />
                  <div className="min-w-0">
                    <p dir="auto">{c.criterion}</p>
                    <p dir="auto" className="mt-1 text-sm text-muted">
                      {c.met ? "Met." : "Not met."} {c.comment}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
          <p dir="auto">{review.summary}</p>
          <div>
            <h4 className="font-medium">Next step</h4>
            <p dir="auto" className="mt-2">
              {review.next_step}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
