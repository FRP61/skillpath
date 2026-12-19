import { expect, it } from "vitest";
import { layoutSkills, type RoadmapSkill } from "./roadmap-layout";
function skill(id: string, ...requires: string[]): RoadmapSkill {
  return { id, name: id, description: id, status: "open", requires };
}
const graph = [skill("a"), skill("b", "a"), skill("c"), skill("d", "a", "b")];
it("layoutSkills puts a skill one column right of its deepest requirement", () => {
  const [a, b, c, d] = layoutSkills(graph).nodes.map((n) => n.position);
  if (!a || !b || !c || !d) throw new Error("Missing skill");
  expect(b.x).toBeGreaterThan(a.x);
  expect(d.x - b.x).toBe(b.x - a.x);
  expect(c.x).toBe(a.x);
  expect(c.y).toBeGreaterThan(a.y);
});
it("layoutSkills creates one edge per requires entry", () => {
  expect(layoutSkills(graph).edges.map((e) => [e.source, e.target])).toEqual([
    ["a", "b"],
    ["a", "d"],
    ["b", "d"],
  ]);
});
it("breaks cycles", () => {
  const result = layoutSkills([skill("a", "b"), skill("b", "a")]);
  expect(result.nodes).toHaveLength(2);
  expect(result.edges).toHaveLength(1);
});

it.each(["missing", "a"])(
  "ignores missing or self requirement %s without shifting columns",
  (id) => {
    const { nodes, edges } = layoutSkills([skill("a", id)]);
    expect(edges).toEqual([]);
    expect(nodes[0]?.position).toEqual({ x: 0, y: 0 });
  },
);
it("creates only one edge for repeated requirements", () => {
  expect(layoutSkills([skill("a"), skill("b", "a", "a")]).edges).toMatchObject([
    { source: "a", target: "b" },
  ]);
});
it("keeps only the first skill for each id", () => {
  const { nodes, edges } = layoutSkills([
    skill("a"),
    skill("b"),
    { ...skill("a", "b"), name: "Duplicate" },
  ]);
  expect(nodes.map((n) => n.data.skill.name)).toEqual(["a", "b"]);
  expect(edges).toEqual([]);
});
it("preserves input order within a column", () => {
  const { nodes } = layoutSkills([
    skill("z", "a"),
    skill("a"),
    skill("c", "a"),
    skill("b", "a"),
  ]);
  const column = nodes
    .filter((n) => n.position.x > 0)
    .sort((a, b) => a.position.y - b.position.y);
  expect(column.map((n) => n.id)).toEqual(["z", "c", "b"]);
  expect(new Set(column.map((n) => n.position.x)).size).toBe(1);
  expect(new Set(column.map((n) => n.position.y)).size).toBe(3);
});
