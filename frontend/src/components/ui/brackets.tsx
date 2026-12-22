import type { ReactNode } from "react";
import { cn } from "./utils";

const corners = [
  "top-0 left-0 border-t-3 border-l-3",
  "top-0 right-0 border-t-3 border-r-3",
  "bottom-0 left-0 border-b-3 border-l-3",
  "right-0 bottom-0 border-r-3 border-b-3",
];

/** Decorative detection frame. Position and size come from className. */
export function Brackets({
  className,
  cornerClassName,
  children,
}: {
  className?: string;
  cornerClassName?: string;
  children?: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute", className)}
    >
      {corners.map((corner) => (
        <span
          key={corner}
          className={cn(
            "absolute size-5 border-accent sm:size-8",
            corner,
            cornerClassName,
          )}
        />
      ))}
      {children}
    </div>
  );
}
