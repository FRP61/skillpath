import { expect, it } from "vitest";
import config from "./vite.config";

it.each([
  ["/api/health", "/health"],
  ["/api/session", "/session"],
  [
    "/api/goals/123/roadmap?next=/api/goals",
    "/goals/123/roadmap?next=/api/goals",
  ],
])("forwards %s to the backend without the API prefix", (url, expected) => {
  const proxy = config.server.proxy["^/api/"];
  expect(proxy.target).toBe("http://127.0.0.1:8000");
  expect(proxy.rewrite(url)).toBe(expected);
});
