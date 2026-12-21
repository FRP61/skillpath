import type { ComponentProps } from "react";
import { cn } from "./utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-panel border-2 border-[#dedbf1] bg-white p-6 shadow-panel",
        className,
      )}
      {...props}
    />
  );
}
