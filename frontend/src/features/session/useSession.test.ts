import { expect, it, vi, beforeEach } from "vitest";
import { useSession, withSessionRetry } from "./useSession";
const post = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({ api: { POST: post } }));
const required = {
  response: new Response(null, { status: 401 }),
  error: { detail: "session_required" },
};
const ok = { response: new Response(), data: { user_id: "u" } };
beforeEach(() => {
  post.mockReset().mockResolvedValue(ok);
});
it("is ready without creating a session", () => {
  expect(useSession()).toEqual({ ready: true });
  expect(post).not.toHaveBeenCalled();
});
it("test_with_session_retry_recreates_session_once_on_401", async () => {
  const call = vi.fn().mockResolvedValueOnce(required).mockResolvedValue(ok);
  expect(await withSessionRetry(call)).toBe(ok);
  expect(post).toHaveBeenCalledWith("/session");
  expect(post).toHaveBeenCalledTimes(1);
  expect(call).toHaveBeenCalledTimes(2);
});
it("test_with_session_retry_does_not_loop_on_second_401", async () => {
  const call = vi.fn().mockResolvedValue(required);
  expect(await withSessionRetry(call)).toBe(required);
  expect(call).toHaveBeenCalledTimes(2);
  expect(post).toHaveBeenCalledTimes(1);
});
it("shares one session across parallel unauthorized requests", async () => {
  const call = vi
    .fn()
    .mockResolvedValueOnce(required)
    .mockResolvedValueOnce(required)
    .mockResolvedValue(ok);
  expect(
    await Promise.all([withSessionRetry(call), withSessionRetry(call)]),
  ).toEqual([ok, ok]);
  expect(post).toHaveBeenCalledTimes(1);
});
it("leaves other 401 responses alone", async () => {
  const other = { ...required, error: { detail: "other" } };
  expect(await withSessionRetry(async () => other)).toBe(other);
  expect(post).not.toHaveBeenCalled();
});
it("reuses the renewed cookie for a late 401", async () => {
  let finish!: (value: typeof required) => void;
  const late = vi
    .fn()
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValue(ok);
  const request = withSessionRetry(late);
  await withSessionRetry(
    vi.fn().mockResolvedValueOnce(required).mockResolvedValue(ok),
  );
  finish(required);
  expect(await request).toBe(ok);
  expect(post).toHaveBeenCalledTimes(1);
});
it("creates another session after the shared promise settles", async () => {
  const call = vi
    .fn()
    .mockResolvedValueOnce(required)
    .mockResolvedValueOnce(required)
    .mockResolvedValue(ok);
  await Promise.all([withSessionRetry(call), withSessionRetry(call)]);
  expect(post).toHaveBeenCalledTimes(1);
  call.mockResolvedValueOnce(required);
  expect(await withSessionRetry(call)).toBe(ok);
  expect(post.mock.calls).toEqual([["/session"], ["/session"]]);
});
it("returns the original 401 if session creation fails", async () => {
  post.mockResolvedValueOnce({ response: new Response(null, { status: 503 }) });
  const call = vi.fn().mockResolvedValue(required);
  expect(await withSessionRetry(call)).toBe(required);
  expect(call).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledTimes(1);
});
it("propagates session rejection and allows a fresh attempt", async () => {
  const failure = new TypeError("Offline");
  post.mockRejectedValueOnce(failure);
  const call = vi
    .fn()
    .mockResolvedValueOnce(required)
    .mockResolvedValueOnce(required)
    .mockResolvedValue(ok);
  await expect(withSessionRetry(call)).rejects.toBe(failure);
  expect(await withSessionRetry(call)).toBe(ok);
  expect(post).toHaveBeenCalledTimes(2);
});
it("does not retry a 503 with session_required detail", async () => {
  const busy = { ...required, response: new Response(null, { status: 503 }) };
  const call = vi.fn().mockResolvedValue(busy);
  expect(await withSessionRetry(call)).toBe(busy);
  expect(call).toHaveBeenCalledTimes(1);
  expect(post).not.toHaveBeenCalled();
});
it("skips the retry if the caller leaves during renewal", async () => {
  const controller = new AbortController();
  post.mockImplementationOnce(async () => {
    controller.abort();
    return ok;
  });
  const call = vi.fn().mockResolvedValue(required);
  await expect(withSessionRetry(call, controller.signal)).rejects.toMatchObject(
    { name: "AbortError" },
  );
  expect(call).toHaveBeenCalledOnce();
});
