import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { waitForServer } from "./health";
const opts = { intervalMs: 2000, timeoutMs: 10000 };
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
it("accepts the first ready response immediately", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(Response.json({ status: "ok" }));
  expect(await waitForServer(fetch, opts)).toBe("ready");
  expect(fetch).toHaveBeenCalledWith(
    "/api/ready",
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(vi.getTimerCount()).toBe(0);
});
it("polls until ready", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValue(new Response());
  const result = waitForServer(fetch, opts);
  await vi.advanceTimersByTimeAsync(2000);
  expect(await result).toBe("ready");
  expect(fetch).toHaveBeenCalledTimes(2);
});
it("retries network errors, 503, 502 and HTML until the deadline", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockRejectedValueOnce(new TypeError())
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValue(
      new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    );
  const result = waitForServer(fetch, opts);
  await vi.advanceTimersByTimeAsync(10000);
  expect(await result).toBe("timeout");
  expect(fetch).toHaveBeenCalledTimes(5);
});
it("caps a hanging request at the overall deadline", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockReturnValue(new Promise(() => {}));
  const done = vi.fn();
  void waitForServer(fetch, opts).then(done);
  await vi.advanceTimersByTimeAsync(9999);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(done).toHaveBeenCalledWith("timeout");
  expect(fetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
});
it("aborts a stalled probe and tries again", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockReturnValueOnce(new Promise(() => {}))
    .mockResolvedValue(new Response());
  const result = waitForServer(fetch, { ...opts, requestTimeoutMs: 1000 });
  await vi.advanceTimersByTimeAsync(1000);
  expect(fetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  await vi.advanceTimersByTimeAsync(2000);
  expect(await result).toBe("ready");
});
