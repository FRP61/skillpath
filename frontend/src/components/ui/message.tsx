import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

/** Stands still with reduced motion. */
export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-5 shrink-0 rounded-full border-2 border-field border-t-accent motion-safe:animate-spin"
    />
  );
}

/** The one waiting state: a ring and a short text. */
export function Loading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-3 text-muted">
      <Spinner />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Something went wrong. A retry button, if there is one, goes below it. */
export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-3">
      <CircleAlert
        aria-hidden="true"
        size={20}
        strokeWidth={1.75}
        className="mt-0.5 shrink-0"
      />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Replaces the content of a page whose goal or skill does not exist. */
export function NotFound({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div role="alert" className="mt-8">
      <h1 className="text-3xl tracking-tight text-text">{title}</h1>
      <p className="mt-3 text-muted">{children}</p>
    </div>
  );
}
