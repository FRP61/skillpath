import type { ComponentProps } from "react";
import { cn } from "./utils";

/** A native radio: the inset shadow leaves the accent dot in the middle. */
export function Radio({
  className,
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  return (
    <input
      data-slot="radio"
      type="radio"
      className={cn(
        "size-6 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-field checked:border-accent checked:bg-accent checked:shadow-[inset_0_0_0_4px_var(--color-page)] disabled:cursor-default forced-colors:appearance-auto",
        className,
      )}
      {...props}
    />
  );
}
