import { Link } from "react-router";
import { buttonStyles } from "@/components/ui/button";
import { StepHeading } from "@/components/ui/step-heading";

/** For a visitor without a session. It must not start one: a new student owns no cards. */
export function NothingYet({ focus }: { focus?: boolean }) {
  return (
    <div className="max-w-xl">
      <StepHeading focus={focus}>Nothing here yet</StepHeading>
      <p className="mt-3 text-muted">
        Set a goal first. Your lessons and review cards stay in the browser
        where you started.
      </p>
      <Link to="/start" className={buttonStyles({ className: "mt-8" })}>
        Set a goal
      </Link>
    </div>
  );
}
