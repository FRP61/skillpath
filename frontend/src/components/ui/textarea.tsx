import type { ComponentProps } from "react";
import { cn } from "./utils";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-28 w-full min-w-0 resize-y rounded-[1.75rem] border border-field bg-surface px-6 py-4 text-base aria-invalid:border-danger disabled:text-muted",
        className,
      )}
      {...props}
    />
  );
}
