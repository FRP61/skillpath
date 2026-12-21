import { useMemo } from "react";
import { ReactFlow, Background, Controls } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { layoutSkills, type RoadmapSkill } from "@/lib/roadmap-layout";
import { SelectionContext, SkillNode } from "./SkillNode";
const nodeTypes = { skill: SkillNode };
export default function SkillMap({
  skills,
  onSelect,
}: {
  skills: RoadmapSkill[];
  onSelect(skillId: string): void;
}) {
  const graph = useMemo(() => {
    const { nodes, edges } = layoutSkills(skills);
    // Nodes are not draggable or selectable, so React Flow would give them
    // pointer-events: none and mouse clicks would fall through to the canvas.
    return {
      edges,
      nodes: nodes.map((node) => ({
        ...node,
        style: { ...node.style, pointerEvents: "all" as const },
      })),
    };
  }, [skills]);
  return (
    <section
      aria-label="Skill map"
      className="h-[55vh] min-h-80 overflow-hidden rounded-panel border border-lilac bg-white shadow-panel"
    >
      <SelectionContext.Provider value={onSelect}>
        <ReactFlow
          {...graph}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
          nodesFocusable={false}
          fitView
          fitViewOptions={{ maxZoom: 1 }}
          minZoom={0.25}
          defaultEdgeOptions={{ style: { stroke: "#64748b", strokeWidth: 2 } }}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </SelectionContext.Provider>
    </section>
  );
}
