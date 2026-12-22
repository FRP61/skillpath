// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useMediaQuery } from "./useMediaQuery";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("follows the media query and stops listening on unmount", () => {
  const media = Object.assign(new EventTarget(), { matches: false });
  const remove = vi.spyOn(media, "removeEventListener");
  vi.stubGlobal("matchMedia", () => media);
  const { result, unmount } = renderHook(() => useMediaQuery("(width < 1px)"));
  expect(result.current).toBe(false);
  act(() => {
    media.matches = true;
    media.dispatchEvent(new Event("change"));
  });
  expect(result.current).toBe(true);
  unmount();
  expect(remove).toHaveBeenCalledOnce();
});
it("is false without matchMedia", () => {
  vi.stubGlobal("matchMedia", undefined);
  expect(renderHook(() => useMediaQuery("print")).result.current).toBe(false);
});
