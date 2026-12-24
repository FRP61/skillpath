import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { LessonHeader } from "@/features/lesson/LessonHeader";
import { NothingYet } from "@/features/system/NothingYet";
import { Flashcard } from "./Flashcard";
import { RoundResult } from "./RoundResult";
import { useReview } from "./useReview";

const back = { to: "/today", label: "Back to today" };

export function Review() {
  const review = useReview();
  const { queue, index, moved } = review;
  if (queue === null) return <NothingYet focus={moved} />;
  const card = queue?.cards[index];
  if (queue && !card)
    return (
      <RoundResult
        score={review.score}
        waiting={Math.max(0, queue.due_count - queue.cards.length)}
        focus={moved}
        onNext={review.nextRound}
      />
    );
  return (
    <div className="space-y-6">
      <LessonHeader back={back} />
      {review.reloaded && (
        <p role="status">
          We loaded your cards again, because your last answer may not have been
          saved.
        </p>
      )}
      {queue && card ? (
        <Flashcard
          key={card.id}
          card={card}
          position={`Card ${index + 1} of ${queue.cards.length}`}
          shown={review.shown}
          onShow={review.show}
          onAnswer={review.answer}
          busy={review.busy}
          error={review.error}
          focus={moved}
        />
      ) : review.failed ? (
        <>
          <ErrorMessage>
            Couldn’t load your cards. Check your connection and try again.
          </ErrorMessage>
          <Button onClick={review.load}>Try again</Button>
        </>
      ) : (
        <Loading>Loading your cards…</Loading>
      )}
    </div>
  );
}
