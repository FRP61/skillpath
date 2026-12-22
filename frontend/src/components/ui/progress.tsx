import type { ComponentProps } from "react";
import { Progress as Primitive } from "radix-ui";
import { cn } from "./utils";

export function Progress({
  className,
  value,
  ...props
}: Omit<ComponentProps<typeof Primitive.Root>, "max" | "value"> & {
  value: number;
}) {
  const percent = Math.max(0, Math.min(value, 100));
  return (
    <Primitive.Root
      data-slot="progress"
      value={percent}
      className={cn("h-2 overflow-hidden rounded-full bg-field", className)}
      {...props}
    >
      <Primitive.Indicator
        className="h-full rounded-full bg-accent motion-safe:transition-transform"
        style={{ transform: "translateX(" + (percent - 100) + "%)" }}
      />
    </Primitive.Root>
  );
}
