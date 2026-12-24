import { Link } from "react-router";
import { Button, buttonStyles } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { ResultHeading } from "@/components/ui/result-heading";
import { plural } from "@/lib/plural";
import type { DeckState } from "./useDeck";

/** The lesson section that makes the cards. The review itself is on /review. */
export function Flashcards({ deck }: { deck: DeckState }) {
  const { busy, count, error, locked } = deck;
  const ready = count !== undefined;
  return (
    <section className="space-y-6 border-t border-line pt-8">
      <div>
        <h2 className="text-2xl tracking-tight">Flashcards</h2>
        <p className="mt-2 text-sm text-muted">
          {ready
            ? "AI-generated cards. They can contain mistakes."
            : "The AI writes short cards on this skill, and you review them over the next days."}
        </p>
      </div>
      {/* In the page before the deck comes, so that its title is announced. */}
      <div aria-live="polite" className="empty:sr-only">
        {ready && <ResultHeading>{plural(count, "card")} ready</ResultHeading>}
      </div>
      {ready ? (
        <>
          <p className="text-muted">
            New cards can be reviewed now. The others come back on their day.
          </p>
          <Link to="/review" className={buttonStyles({ variant: "secondary" })}>
            Review cards
          </Link>
        </>
      ) : (
        <>
          {error && <ErrorMessage>{error.message}</ErrorMessage>}
          <Button
            variant="secondary"
            aria-disabled={busy || locked}
            onClick={deck.make}
          >
            {error?.retry ? "Try again" : "Make flashcards"}
          </Button>
          {busy && <Loading>Making your flashcards…</Loading>}
        </>
      )}
    </section>
  );
}
