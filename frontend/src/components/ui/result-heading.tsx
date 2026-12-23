import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * The title of a result that arrives after a wait. It takes the focus when it appears,
 * unless the student has already moved on to another part of the page. Then the live
 * region only announces it. Needs a <section> around it and a new key for each result.
 */
export function ResultHeading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (
      !active ||
      active === document.body ||
      heading.current?.closest("section")?.contains(active)
    )
      heading.current?.focus();
  }, []);
  return (
    <h3
      ref={heading}
      tabIndex={-1}
      // The bottom margin brings the start of the result into view with its title.
      className="scroll-mt-6 scroll-mb-80 text-2xl tracking-tight wrap-anywhere tabular-nums outline-hidden"
    >
      {children}
    </h3>
  );
}
