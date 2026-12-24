import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "@/api/client";
import { Button, buttonStyles } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { SharePassport } from "@/features/passport/SharePassport";
import { withTimeZone } from "@/features/progress/withTimeZone";
import { NothingYet } from "@/features/system/NothingYet";
import { whenAwake } from "@/features/system/whenAwake";
import { plural } from "@/lib/plural";

/** What to do now. XP and the streak are in the header above it. */
export function Today() {
  const client = useQueryClient();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["today"],
    retry: false,
    networkMode: "always",
    // Reviews, quizzes and practice change these numbers, so nothing is kept between visits.
    gcTime: 0,
    // No withSessionRetry: a new session would only make an empty student.
    queryFn: async ({ signal }) => {
      const { data, response } = await whenAwake(
        (signal) =>
          withTimeZone(
            (tz) => api.GET("/me/today", { params: { query: { tz } }, signal }),
            signal,
          ),
        signal,
      );
      if (response.status === 401) return null;
      if (!data) throw response;
      // The header does not wait for a sleeping server, so its own request may have failed.
      client.setQueryData(["progress"], data.progress);
      return data;
    },
  });
  if (data === null) return <NothingYet />;
  if (!data)
    return isPending ? (
      <Loading>Loading your day…</Loading>
    ) : (
      <>
        <ErrorMessage>
          Couldn’t load your day. Check your connection and try again.
        </ErrorMessage>
        <Button className="mt-6" onClick={() => void refetch()}>
          Try again
        </Button>
      </>
    );

  const { due_cards: due, next_skill: next } = data;
  // One bright button: the first thing there is to do.
  const main = due ? "cards" : next ? "lesson" : "goal";
  const style = (action: typeof main) =>
    buttonStyles({ variant: action === main ? "primary" : "secondary" });
  return (
    <>
      <h1 className="text-3xl tracking-tight sm:text-4xl">Today</h1>
      <div className="mt-8 divide-y divide-line border-y border-line">
        <Row
          title={
            due
              ? plural(due, "card") + " to review"
              : "No cards to review right now"
          }
          text={
            due
              ? "Say what you remember before you look at the answer."
              : "Cards come from “Make flashcards” in a lesson and from quiz questions you miss."
          }
        >
          {due > 0 && (
            <Link to="/review" className={style("cards")}>
              Review cards
            </Link>
          )}
        </Row>
        {next ? (
          <Row label="Next skill" title={next.name} text={next.goal}>
            <Link to={"/skills/" + next.id} className={style("lesson")}>
              Open lesson
            </Link>
            <Link
              to={"/goals/" + next.goal_id}
              className={buttonStyles({ variant: "quiet" })}
            >
              Skill map
            </Link>
          </Row>
        ) : (
          <Row
            title="No open skill right now"
            text="A new goal gives you a new skill map."
          />
        )}
      </div>
      <Link to="/start" className={style("goal") + " mt-8"}>
        New goal
      </Link>
      <SharePassport />
    </>
  );
}

function Row({
  label,
  title,
  text,
  children,
}: {
  label?: string;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 py-8">
      <div className="min-w-0 basis-96 grow wrap-anywhere">
        {label && <p className="mb-1 text-muted">{label}</p>}
        <h2 dir="auto" className="text-2xl tracking-tight tabular-nums">
          {title}
        </h2>
        <p dir="auto" className="mt-2 text-muted">
          {text}
        </p>
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </section>
  );
}
