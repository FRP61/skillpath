import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { cn } from "./utils";

/**
 * The title of one step of a flow. With `focus` it takes the focus when it appears,
 * so a keyboard or screen reader user starts at the new step. Give each step its own key.
 */
export function StepHeading({
  focus = false,
  className,
  ...props
}: ComponentProps<"h1"> & { focus?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Before the paint, so the focus is never on the step that has just gone.
  useLayoutEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className={cn(
        "text-3xl leading-tight tracking-tight text-balance wrap-anywhere outline-hidden sm:text-4xl",
        className,
      )}
      {...props}
    />
  );
}
