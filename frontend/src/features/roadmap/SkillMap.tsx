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
      className="h-[55vh] min-h-80 overflow-hidden rounded-panel border border-line"
    >
      <SelectionContext.Provider value={onSelect}>
        <ReactFlow
          {...graph}
          nodeTypes={nodeTypes}
          forceColorMode="dark"
          className="[--xy-background-color:var(--color-page)]"
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
          nodesFocusable={false}
          fitView
          fitViewOptions={{ maxZoom: 1 }}
          minZoom={0.25}
          defaultEdgeOptions={{
            style: { stroke: "var(--color-field)", strokeWidth: 2 },
          }}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </SelectionContext.Provider>
    </section>
  );
}
