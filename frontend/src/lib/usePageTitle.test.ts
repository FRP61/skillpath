// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { usePageTitle } from "./usePageTitle";

it("clears the previous title when the next route has no title hook", () => {
  const { unmount } = renderHook(() => usePageTitle("Vectors"));
  unmount();
  expect(document.title).toBe("SkillPath");
});

it("puts the page name before the product and drops it when it is unknown", () => {
  const { rerender } = renderHook(({ page }) => usePageTitle(page), {
    initialProps: { page: "Vectors" as string | undefined },
  });
  expect(document.title).toBe("Vectors · SkillPath");
  rerender({ page: undefined });
  expect(document.title).toBe("SkillPath");
});
