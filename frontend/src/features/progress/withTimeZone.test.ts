import { afterEach, expect, it, vi } from "vitest";
import { withTimeZone } from "./withTimeZone";

const ok = { response: new Response(), data: 1 };
const badZone = {
  response: new Response(null, { status: 400 }),
  error: { detail: "invalid_time_zone" },
};
function zone(timeZone: string) {
  // Not an arrow: Intl.DateTimeFormat can be called with and without `new`.
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function () {
    return { resolvedOptions: () => ({ timeZone }) } as Intl.DateTimeFormat;
  });
}
afterEach(() => vi.restoreAllMocks());

it("asks in the time zone of the browser", async () => {
  zone("Europe/Kyiv");
  const load = vi.fn().mockResolvedValue(ok);
  expect(await withTimeZone(load, new AbortController().signal)).toBe(ok);
  expect(load).toHaveBeenCalledExactlyOnceWith("Europe/Kyiv");
});
it("asks again in UTC when the server does not know the zone", async () => {
  zone("Mars/Base");
  const load = vi.fn().mockResolvedValueOnce(badZone).mockResolvedValue(ok);
  expect(await withTimeZone(load, new AbortController().signal)).toBe(ok);
  expect(load.mock.calls).toEqual([["Mars/Base"], ["UTC"]]);
});
it("does not ask again after a cancel", async () => {
  zone("Mars/Base");
  const controller = new AbortController();
  const load = vi.fn(async () => {
    controller.abort();
    return badZone;
  });
  await expect(withTimeZone(load, controller.signal)).rejects.toThrow();
  expect(load).toHaveBeenCalledOnce();
});
