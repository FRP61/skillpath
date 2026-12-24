import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { whenAwake } from "./whenAwake";

const reply = (status: number) => ({
  response: new Response(null, { status }),
});
const ready = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", ready);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  ready.mockReset();
});

it.each([200, 401, 500])("passes on a %i without waiting", async (status) => {
  const answer = reply(status);
  const read = vi.fn().mockResolvedValue(answer);
  expect(await whenAwake(read, new AbortController().signal)).toBe(answer);
  expect(ready).not.toHaveBeenCalled();
});
it.each([
  ["no connection", () => Promise.reject(new TypeError("offline"))],
  ["502", () => Promise.resolve(reply(502))],
  ["503", () => Promise.resolve(reply(503))],
  ["504", () => Promise.resolve(reply(504))],
])("after %s waits for the server and reads once more", async (_, first) => {
  ready
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValue(new Response());
  const answer = reply(200);
  const read = vi.fn().mockImplementationOnce(first).mockResolvedValue(answer);
  const result = whenAwake(read, new AbortController().signal);
  await vi.advanceTimersByTimeAsync(1999);
  expect(read).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toBe(answer);
  expect(read).toHaveBeenCalledTimes(2);
});
it("does not read again after a cancel", async () => {
  ready.mockRejectedValue(new TypeError("offline"));
  const controller = new AbortController();
  const read = vi.fn().mockResolvedValue(reply(503));
  const result = whenAwake(read, controller.signal);
  const failed = expect(result).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(100);
  controller.abort();
  await failed;
  expect(read).toHaveBeenCalledOnce();
});

it("stops after the readiness deadline", async () => {
  ready.mockResolvedValue(new Response(null, { status: 503 }));
  const read = vi.fn().mockResolvedValue(reply(503));
  const result = whenAwake(read, new AbortController().signal);
  const failed = expect(result).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(120000);
  await failed;
  expect(read).toHaveBeenCalledOnce();
});
