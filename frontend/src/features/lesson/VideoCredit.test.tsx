// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { it, expect, afterEach } from "vitest";
import { VideoCredit } from "./VideoCredit";
afterEach(cleanup);
const video = {
  id: "a",
  source_name: "MIT",
  source_url: "https://mit.edu/",
  title: "Intro",
  youtube_id: "abc_123-xyz",
  licence: "CC",
  duration_seconds: 10,
  has_transcript: false,
  reason: "",
};
it.each(["http://mit.edu", "data:text/plain,abc", "garbage"])(
  "renders %s as text",
  (source_url) => {
    render(<VideoCredit video={{ ...video, source_url }} />);
    expect(screen.getByText("MIT").closest("a")).toBeNull();
  },
);
it("protects external links", () => {
  render(<VideoCredit video={video} />);
  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(2);
  for (const link of links)
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
});
