import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

/** Also used by links that look like buttons. */
export const buttonStyles = cva(
  "inline-flex cursor-pointer items-center justify-center gap-3 rounded-full font-medium transition-colors disabled:cursor-default disabled:bg-surface disabled:text-muted aria-disabled:pointer-events-none aria-disabled:bg-surface aria-disabled:text-muted",
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent not-disabled:hover:bg-accent/90",
        secondary: "border border-field not-disabled:hover:bg-surface",
        // For the way around the main action, such as "Skip the test".
        quiet:
          "text-muted not-disabled:hover:bg-surface not-disabled:hover:text-text disabled:bg-transparent",
      },
      size: {
        default: "min-h-12 px-6 py-2 text-base",
        large: "min-h-14 px-8 py-3 text-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonStyles>) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(buttonStyles({ variant, size }), className)}
      {...props}
    />
  );
}
