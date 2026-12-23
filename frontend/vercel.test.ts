import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const config = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8"),
) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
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

it("keeps what the YouTube player needs", () => {
  const policy = headers["Content-Security-Policy"];
  expect(policy).toContain("script-src 'self' https://www.youtube.com");
  expect(policy).toContain("frame-src https://www.youtube-nocookie.com");
  // Without a referrer the player refuses to start (error 153).
  expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["Permissions-Policy"]).not.toMatch(
    /autoplay|fullscreen|encrypted-media|picture-in-picture/,
  );
});
