import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([
  ["https://api.example.test/v1", "https://api.example.test/v1/health"],
  [undefined, "http://localhost:5173/api/health"],
  ["", "http://localhost:5173/api/health"],
])(
  "includes credentials with VITE_API_URL=%j",
  async (baseUrl, expectedUrl) => {
    vi.stubEnv("VITE_API_URL", baseUrl);
    // Node's Request needs an explicit origin for browser-relative URLs.
    vi.stubGlobal(
      "Request",
      class extends Request {
        constructor(input: string, init?: RequestInit) {
          super(new URL(input, "http://localhost:5173"), init);
        }
      },
    );
    const fetch = vi
      .fn<(request: Request) => Promise<Response>>()
      .mockResolvedValue(Response.json({ status: "ok" }));
    vi.stubGlobal("fetch", fetch);

    const { api } = await import("./client");
    await api.GET("/health");

    expect(fetch.mock.calls[0]?.[0]).toMatchObject({
      url: expectedUrl,
      credentials: "include",
    });
  },
);
