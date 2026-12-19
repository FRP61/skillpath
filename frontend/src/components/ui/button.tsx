import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

const styles = cva(
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-action px-5 text-lg font-bold cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-6 focus-visible:outline-ink enabled:active:translate-y-1 enabled:active:shadow-none disabled:cursor-default disabled:bg-lilac disabled:text-ink disabled:shadow-none",
  {
    variants: {
      variant: {
        primary:
          "bg-brand text-white shadow-action enabled:hover:bg-brand-deep",
        secondary:
          "bg-white border-2 border-brand text-brand enabled:hover:bg-lilac",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

export function Button({
  className,
  variant,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof styles>) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(styles({ variant }), className)}
      {...props}
    />
  );
}
