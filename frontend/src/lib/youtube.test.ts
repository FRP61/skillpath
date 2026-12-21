// @vitest-environment jsdom
import { it, vi, expect, afterEach } from "vitest";
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  document.head.replaceChildren();
});
it.each(["error", "timeout"])("recovers from script %s", async (cause) => {
  vi.useFakeTimers();
  const { loadYouTube } = await import("./youtube");
  const first = loadYouTube();
  const failed = expect(first).rejects.toThrow();
  const script = document.head.querySelector("script")!;
  if (cause === "error") script.dispatchEvent(new Event("error"));
  else vi.advanceTimersByTime(10000);
  expect(script.isConnected).toBe(false);
  await failed;
  const next = loadYouTube();
  const replacement = document.head.querySelector("script");
  expect(replacement).toBeTruthy();
  expect(replacement).not.toBe(script);
  vi.stubGlobal("YT", { Player: vi.fn() });
  window.onYouTubeIframeAPIReady?.();
  expect(await next).toBe(window.YT);
});
