import type { components } from "@/api/schema";
type Citation = components["schemas"]["Citation"];

export function parseMarkers(text: string, citations: Citation[]) {
  const parts: (string | Citation)[] = [];
  let cursor = 0;
  // Match the service's boundary so code like arr[1] remains intact.
  for (const match of text.matchAll(
    /(?<![A-Za-z0-9_])\[(\d+(?:\s*,\s*\d+)*)\]/g,
  )) {
    // A closing bracket can precede a marker only in a citation chain.
    if (text[match.index - 1] === "]" && match.index !== cursor) continue;
    const tokens = match[1]!.split(/(\s*,\s*)/);
    const numbers = tokens.filter((_, i) => i % 2 === 0);
    const sources = numbers.map((n) =>
      citations.find((c) => c.number === Number(n)),
    );
    if (!sources.some(Boolean)) continue;
    if (match.index > cursor) parts.push(text.slice(cursor, match.index));
    sources.forEach((source, i) => {
      if (i > 0) parts.push(tokens[2 * i - 1]!);
      parts.push(source ?? "[" + numbers[i] + "]");
    });
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
