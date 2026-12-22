import { cn } from "./utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-3 text-2xl font-medium",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 48 32"
        className="h-[0.8em] shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
      >
        <path d="M2 30 16 9M16 30 32 5M30 30 46 2" />
      </svg>
      SkillPath
    </span>
  );
}
