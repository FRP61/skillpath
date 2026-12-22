import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ReactFlow, BaseEdge, type EdgeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  NODE_WIDTH,
  ROW_HEIGHT,
  centerNode,
  clampPan,
  columnWidth,
  layoutSkills,
  revealNode,
  type RoadmapSkill,
} from "@/lib/roadmap-layout";
import { SelectionContext, SkillNode } from "./SkillNode";

function BypassEdge({ sourceX, sourceY, targetX, targetY, style }: EdgeProps) {
  // Turn in the gaps between columns, clear of even three-line labels.
  const left = sourceX + NODE_WIDTH / 2 - 18;
  const right = targetX - NODE_WIDTH / 2 + 18;
  const path = `M ${sourceX} ${sourceY} H ${left - 12} q 12 0 12 -12 V 20 q 0 -12 12 -12 H ${right - 12} q 12 0 12 12 V ${targetY - 12} q 0 12 12 12 H ${targetX}`;
  return <BaseEdge path={path} style={style} />;
}
const edgeTypes = { bypass: BypassEdge };
const nodeTypes = { skill: SkillNode };

export default function SkillMap({
  skills,
  selectedId,
  onSelect,
}: {
  skills: RoadmapSkill[];
  selectedId?: string;
  onSelect(skillId: string, pointer: boolean): void;
}) {
  const section = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  // Undefined until the student moves the map: it then follows the selected skill.
  const [pan, setPan] = useState<number>();
  useLayoutEffect(() => {
    const element = section.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const { nodes, edges, column, mapWidth, height } = useMemo(() => {
    const { columns } = layoutSkills(skills);
    const column = columnWidth(columns, width);
    const { nodes, edges, rows } = layoutSkills(skills, column);
    return {
      column,
      mapWidth: (columns - 1) * column + NODE_WIDTH,
      height: rows * ROW_HEIGHT,
      // Nodes are not draggable or selectable, so React Flow would give them
      // pointer-events: none and mouse clicks would fall through to the canvas.
      nodes: nodes.map((node) => ({
        ...node,
        style: { pointerEvents: "all" as const },
      })),
      // Done edges come last, so they are drawn over the grey ones.
      edges: edges
        .map((edge) => ({
          ...edge,
          style: {
            stroke: `var(--color-${edge.data?.done ? "accent" : "field"})`,
            strokeWidth: 2.5,
          },
        }))
        .sort((a, b) => Number(a.data?.done) - Number(b.data?.done)),
    };
  }, [skills, width]);

  const nodeX = (id?: string) =>
    nodes.find((node) => node.id === id)?.position.x ?? 0;
  const x = clampPan(
    pan ?? centerNode(nodeX(selectedId), width),
    width,
    mapWidth,
  );
  const reveal = (id: string) =>
    setPan(revealNode(x, nodeX(id), width, column));
  const overflows = mapWidth > width;

  return (
    <section
      ref={section}
      aria-label="Skill map"
      style={{ height }}
      onFocus={(event) => {
        // Only for the keyboard: moving the map under a pressed mouse button would lose the click.
        if (!event.target.matches(":focus-visible")) return;
        const node = event.target.closest<HTMLElement>(".react-flow__node");
        if (node?.dataset.id) reveal(node.dataset.id);
      }}
    >
      <SelectionContext.Provider
        value={{
          selectedId,
          onSelect: (id, pointer) => {
            reveal(id);
            onSelect(id, pointer);
          },
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          forceColorMode="dark"
          className="[--xy-attribution-background-color:transparent] [--xy-background-color:transparent]"
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
          nodesFocusable={false}
          // The map moves sideways only and never zooms, so the names stay readable.
          viewport={{ x, y: 0, zoom: 1 }}
          onViewportChange={(viewport) => setPan(viewport.x)}
          translateExtent={[
            [0, 0],
            [Math.max(mapWidth, width), height],
          ]}
          minZoom={1}
          maxZoom={1}
          panOnDrag={overflows}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
        />
      </SelectionContext.Provider>
    </section>
  );
}
