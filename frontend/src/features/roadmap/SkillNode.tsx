import { createContext, useContext } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { CIRCLE_CENTER_Y, type SkillFlowNode } from "@/lib/roadmap-layout";
import { SkillButton } from "./SkillButton";

export const SelectionContext = createContext<{
  selectedId?: string;
  onSelect(skillId: string, pointer: boolean): void;
}>({ onSelect() {} });

// An edge starts at the outer side of its 6px handle, so 23px puts it exactly on
// the side of the circle (radius 26px, centered in the node).
const handleStyle = { top: CIRCLE_CENTER_Y };
const handleClass = "opacity-0";

export function SkillNode({ data: { skill } }: NodeProps<SkillFlowNode>) {
  const { selectedId, onSelect } = useContext(SelectionContext);
  return (
    <>
      <Handle
        type="target"
        position={Position.Left}
        style={{ ...handleStyle, left: "calc(50% - 23px)" }}
        className={handleClass}
      />
      <SkillButton
        skill={skill}
        selected={skill.id === selectedId}
        onSelect={onSelect}
        className="size-full flex-col gap-4 pt-3.5 text-center"
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ ...handleStyle, right: "calc(50% - 23px)" }}
        className={handleClass}
      />
    </>
  );
}
