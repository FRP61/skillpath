import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const config = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8"),
) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
  rewrites: { source: string; destination: string }[];
};
const rule = config.headers.find(({ source }) => source === "/(.*)")!;
const headers = Object.fromEntries(
  rule.headers.map(({ key, value }) => [key, value]),
);

it("sends the security headers on every path", () => {
  expect(headers).toMatchObject({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  });
  expect(headers["Content-Security-Policy"]).toContain(
    "frame-ancestors 'none'",
  );
});

it.each([
  "/p/token",
  "/P/token",
  "/p/token/",
  "/",
  "/skills/123",
  "/privacy.html",
])("sets a single referrer policy on %s regardless of rule order", (path) => {
  const matches = config.headers
    .filter(({ source }) => new RegExp("^" + source + "$").test(path))
    .flatMap(({ headers }) => headers);
  const passport = /^\/p\//i.test(path);
  expect(matches.filter(({ key }) => key === "Referrer-Policy")).toEqual([
    {
      key: "Referrer-Policy",
      value: passport ? "no-referrer" : "strict-origin",
    },
  ]);
  if (passport) {
    expect(matches).toContainEqual({ key: "X-Robots-Tag", value: "noindex" });
    expect(matches).toContainEqual({ key: "Cache-Control", value: "no-store" });
  }
});

it("forwards /api to the API before the app fallback", () => {
  expect(config.rewrites).toEqual([
    {
      source: "/api/:path*",
      destination: "https://skillpath-api-u8j7.onrender.com/:path*",
    },
    { source: "/(.*)", destination: "/index.html" },
  ]);
});

it("keeps what the YouTube player needs", () => {
  const policy = headers["Content-Security-Policy"];
  expect(policy).toContain("script-src 'self' https://www.youtube.com");
  expect(policy).toContain("frame-src https://www.youtube-nocookie.com");
  // Without a referrer the player refuses to start (error 153).
  expect(headers["Permissions-Policy"]).not.toMatch(
    /autoplay|fullscreen|encrypted-media|picture-in-picture/,
  );
});
