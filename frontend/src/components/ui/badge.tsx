import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

const styles = cva(
  "inline-flex items-center gap-2 rounded-full px-4 py-2 font-medium",
  {
    variants: {
      variant: {
        xp: "bg-accent text-on-accent",
        streak: "border border-accent",
        default: "border border-field",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof styles>) {
  return (
    <span
      data-slot="badge"
      className={cn(styles({ variant }), className)}
      {...props}
    />
  );
}
