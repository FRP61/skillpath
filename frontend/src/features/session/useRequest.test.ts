// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "@/api/client";
import { useRequest } from "./useRequest";

vi.mock("@/api/client", () => ({ api: { POST: vi.fn() } }));
afterEach(cleanup);

const answer = { response: new Response(), data: "ok" };
function deferred() {
  let finish!: (value: typeof answer) => void;
  const promise = new Promise<typeof answer>((resolve) => (finish = resolve));
  return { promise, finish };
}

it("sends one request for two calls before a re-render", async () => {
  const { promise, finish } = deferred();
  const call = vi.fn(() => promise);
  const done = vi.fn();
  const { result } = renderHook(() => useRequest());
  act(() => {
    void result.current.send(call, done);
    void result.current.send(call, done);
  });
  expect(result.current.busy).toBe(true);
  await act(async () => finish(answer));
  expect(call).toHaveBeenCalledTimes(1);
  expect(done).toHaveBeenCalledExactlyOnceWith(answer);
  expect(result.current.busy).toBe(false);
});

it("reports a lost connection as no result", async () => {
  const done = vi.fn();
  const { result } = renderHook(() => useRequest());
  await act(async () =>
    result.current.send(() => Promise.reject(new TypeError()), done),
  );
  expect(done).toHaveBeenCalledExactlyOnceWith(undefined);
  expect(result.current.busy).toBe(false);
});

it("ignores the answer of a cancelled request and allows a new one", async () => {
  const late = deferred();
  const done = vi.fn();
  const { result } = renderHook(() => useRequest());
  act(() => void result.current.send(() => late.promise, done));
  act(() => result.current.cancel());
  expect(result.current.busy).toBe(false);
  const next = deferred();
  const nextDone = vi.fn();
  act(() => void result.current.send(() => next.promise, nextDone));
  await act(async () => late.finish(answer));
  expect(done).not.toHaveBeenCalled();
  expect(result.current.busy).toBe(true);
  await act(async () => next.finish(answer));
  expect(nextDone).toHaveBeenCalledTimes(1);
});

it("ignores the answer after the screen is closed", async () => {
  const late = deferred();
  const done = vi.fn();
  const { result, unmount } = renderHook(() => useRequest());
  act(() => void result.current.send(() => late.promise, done));
  unmount();
  await act(async () => late.finish(answer));
  expect(done).not.toHaveBeenCalled();
});

it.each([
  [true, 1],
  [false, 0],
])(
  "on 401 with newSession %s starts %i sessions",
  async (newSession, count) => {
    const start = vi.mocked(api.POST).mockReset();
    start.mockResolvedValue({ response: new Response() } as never);
    const guest = {
      response: new Response(null, { status: 401 }),
      error: { detail: "session_required" },
    };
    const done = vi.fn();
    const { result } = renderHook(() => useRequest({ newSession }));
    await act(async () => result.current.send(async () => guest, done));
    expect(done).toHaveBeenCalledExactlyOnceWith(guest);
    expect(start).toHaveBeenCalledTimes(count);
  },
);
