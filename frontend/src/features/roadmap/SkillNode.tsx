import { createContext, useContext } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Check, LockKeyhole, ArrowRight } from "lucide-react";
import type { SkillFlowNode } from "@/lib/roadmap-layout";
export const SelectionContext = createContext<((id: string) => void) | null>(
  null,
);
const styles = {
  locked: "bg-surface text-muted border-field",
  open: "bg-page border-accent",
  done: "bg-accent text-on-accent border-accent",
};
export function SkillNode({ data: { skill } }: NodeProps<SkillFlowNode>) {
  const select = useContext(SelectionContext);
  const locked = skill.status === "locked";
  const Icon = locked
    ? LockKeyhole
    : skill.status === "done"
      ? Check
      : ArrowRight;
  return (
    <>
      <Handle type="target" position={Position.Left} />
      <button
        type="button"
        disabled={locked}
        aria-disabled={locked}
        title={skill.name}
        onClick={() => select?.(skill.id)}
        className={`nodrag h-28 w-56 rounded-action border-2 px-4 text-left enabled:cursor-pointer ${styles[skill.status]}`}
      >
        <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
          <Icon size={16} aria-hidden />
          {skill.status}
        </span>
        <span className="mt-2 line-clamp-2 text-base font-bold wrap-anywhere">
          {skill.name}
        </span>
      </button>
      <Handle type="source" position={Position.Right} />
    </>
  );
}
