import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

export type BackLink = { to: string; label: string };

/** Back to the skill's map when it is known, otherwise to the goal question. */
export function backLink(goalId?: string): BackLink {
  return goalId
    ? { to: "/goals/" + goalId, label: "Back to skill map" }
    : { to: "/start", label: "Back to start" };
}

/** The label is visible until there is a title to stand next to the arrow. */
export function LessonHeader({
  back,
  children,
}: {
  back: BackLink;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-x-4">
      <Link
        to={back.to}
        aria-label={back.label}
        className="-ml-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-full px-2.5 transition-colors hover:bg-surface"
      >
        <ArrowLeft aria-hidden="true" size={24} strokeWidth={1.75} />
        {!children && <span>{back.label}</span>}
      </Link>
      {children && (
        <h1 className="min-w-0 flex-1 text-3xl leading-11 tracking-tight sm:text-4xl sm:leading-11">
          {children}
        </h1>
      )}
    </div>
  );
}
