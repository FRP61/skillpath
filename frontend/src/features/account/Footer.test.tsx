// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Footer } from "./Footer";

const del = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({ api: { DELETE: del } }));
const assign = vi.fn();

beforeEach(() => {
  vi.stubGlobal("location", { ...window.location, assign });
});
afterEach(() => {
  cleanup();
  del.mockReset();
  assign.mockReset();
  vi.unstubAllGlobals();
});

const button = () => screen.getByRole("button", { name: "Delete my data" });

it("links to the privacy notice, the terms and the YouTube notice", () => {
  render(<Footer />);
  const href = (name: string) =>
    screen.getByRole("link", { name }).getAttribute("href");
  expect(href("Privacy")).toBe("/privacy.html");
  expect(href("Terms")).toBe("/terms.html");
  expect(href("Google Privacy Policy")).toBe(
    "https://policies.google.com/privacy",
  );
  expect(screen.getByText(/uses YouTube API Services/i)).toBeTruthy();
});

it("asks before deleting and does nothing when the student says no", () => {
  vi.stubGlobal("confirm", () => false);
  render(<Footer />);
  fireEvent.click(button());
  expect(del).not.toHaveBeenCalled();
});

it.each([204, 401])(
  "starts over after %s: the data is gone or never existed",
  async (status) => {
    vi.stubGlobal("confirm", () => true);
    del.mockResolvedValue({ response: new Response(null, { status }) });
    render(<Footer />);
    fireEvent.click(button());
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith("/"));
    expect(del).toHaveBeenCalledWith("/me");
  },
);

it("says so when the server cannot delete, and can be tried again", async () => {
  vi.stubGlobal("confirm", () => true);
  del.mockRejectedValue(new TypeError("offline"));
  render(<Footer />);
  fireEvent.click(button());
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /could not delete/i,
  );
  expect(assign).not.toHaveBeenCalled();
  expect(button()).toHaveProperty("disabled", false);
});

it("treats a server error as not deleted and shows the button busy meanwhile", async () => {
  vi.stubGlobal("confirm", () => true);
  let finish: (value: { response: Response }) => void = () => {};
  del.mockReturnValue(
    new Promise<{ response: Response }>((resolve) => (finish = resolve)),
  );
  render(<Footer />);
  fireEvent.click(button());
  const busy = screen.getByRole("button", { name: "Deleting…" });
  expect(busy).toHaveProperty("disabled", true);
  finish({ response: new Response("{}", { status: 500 }) });
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /could not delete/i,
  );
  expect(assign).not.toHaveBeenCalled();
});
