import type { ComponentProps } from "react";
import { cn } from "./utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(
        "min-h-14 w-full min-w-0 rounded-full border border-field bg-surface px-6 text-base sm:text-lg aria-invalid:border-danger disabled:text-muted",
        className,
      )}
      {...props}
    />
  );
}
