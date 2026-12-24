// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SharePassport } from "./SharePassport";

const api = vi.hoisted(() => ({ POST: vi.fn(), DELETE: vi.fn() }));
vi.mock("@/api/client", () => ({ api }));
const writeText = vi.fn();

const ok = (name: string | null = null) => ({
  response: new Response(),
  data: { token: "tok_1", name },
});
const fail = (status: number, detail = "") => ({
  response: new Response(null, { status }),
  error: { detail },
});
const button = (name: string) => screen.getByRole("button", { name });
const nameField = () =>
  screen.getByLabelText<HTMLInputElement>("Name on the page (optional)");
const linkField = () =>
  screen.queryByRole<HTMLInputElement>("textbox", { name: "Passport link" });
const type = (value: string) =>
  fireEvent.change(nameField(), { target: { value } });
const body = (call: number) => api.POST.mock.calls[call]![1].body;

async function getLink(name: string | null = null) {
  api.POST.mockResolvedValue(ok(name));
  render(<SharePassport />);
  fireEvent.click(button("Get my link"));
  await screen.findByRole("heading", { name: "Your link is ready" });
}

beforeEach(() => {
  vi.stubGlobal("confirm", vi.fn().mockReturnValue(true));
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("says what the link shows before anything is sent, as the privacy notice does", () => {
  render(<SharePassport />);
  const text = document.getElementById("passport-visible")!.textContent!;
  const notice = new DOMParser()
    .parseFromString(readFileSync("public/privacy.html", "utf8"), "text/html")
    .body.textContent!.replace(/\s+/g, " ");
  // The notice speaks of a link that is already there: "the name you chose".
  expect(notice).toContain(
    text.slice(text.indexOf("the name")).replace("you choose", "you chose"),
  );
  // The API cannot tell whether there is a link, so the page does not guess.
  screen.getByText("If you already have a link, you get the same one.");
  expect(document.body.textContent).not.toMatch(/no link|have a link yet/i);
  expect(screen.queryByRole("button", { name: "Revoke link" })).toBeNull();
  expect(api.POST).not.toHaveBeenCalled();
});

it("gets the link without touching a name saved earlier, and shows that name", async () => {
  await getLink("Ann");
  expect(body(0)).toEqual({});
  const address = window.location.origin + "/p/tok_1";
  expect(linkField()!.value).toBe(address);
  const open = screen.getByRole("link", { name: "Open page" });
  expect(open.getAttribute("href")).toBe(address);
  expect(open.getAttribute("rel")).toBe("noopener noreferrer");
  expect(nameField().value).toBe("Ann");
  expect(screen.getByText("Ann").tagName).toBe("BDI");
});

it("sends a typed name trimmed, then removes it", async () => {
  api.POST.mockResolvedValueOnce(ok("Ann"));
  render(<SharePassport />);
  type("  Ann ");
  fireEvent.click(button("Get my link"));
  await screen.findByText("Ann");
  api.POST.mockResolvedValueOnce(ok(null));
  type("");
  fireEvent.click(button("Save name"));
  await screen.findByText("No name on the page");
  expect([body(0), body(1)]).toEqual([{ name: "Ann" }, { name: "" }]);
});

it.each([
  ["61 characters", "a".repeat(61)],
  ["a direction character", "Ann‮"],
  ["a control character", "A\u0007nn"],
])("does not send a name with %s", (_, value) => {
  render(<SharePassport />);
  type(value);
  fireEvent.click(button("Get my link"));
  screen.getByRole("alert");
  expect(document.activeElement).toBe(nameField());
  expect(nameField().getAttribute("aria-invalid")).toBe("true");
  expect(api.POST).not.toHaveBeenCalled();
});

it("counts an emoji as one character, as the server does", async () => {
  api.POST.mockResolvedValue(ok("😀".repeat(60)));
  render(<SharePassport />);
  type("😀".repeat(60));
  fireEvent.click(button("Get my link"));
  await screen.findByRole("heading", { name: "Your link is ready" });
});

it("explains a name that only the server rejects", async () => {
  api.POST.mockResolvedValue(fail(422));
  render(<SharePassport />);
  type("Ann");
  fireEvent.click(button("Get my link"));
  expect((await screen.findByRole("alert")).textContent).toMatch(/60 char/);
  expect(nameField().value).toBe("Ann");
});

it("copies the link", async () => {
  await getLink();
  fireEvent.click(button("Copy link"));
  await screen.findByText("Link copied");
  expect(writeText).toHaveBeenCalledWith(window.location.origin + "/p/tok_1");
});

it("selects the link when the browser does not allow copying", async () => {
  writeText.mockRejectedValue(new Error("NotAllowedError"));
  await getLink();
  fireEvent.click(button("Copy link"));
  await screen.findByText(/Couldn’t copy the link/);
  const field = linkField()!;
  expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length);
});

it("revokes only after a confirmation", async () => {
  vi.mocked(confirm).mockReturnValueOnce(false);
  await getLink("Ann");
  fireEvent.click(button("Revoke link"));
  expect(api.DELETE).not.toHaveBeenCalled();

  const response = new Response(null, { status: 204 });
  api.DELETE.mockResolvedValue({ response });
  fireEvent.click(button("Revoke link"));
  const title = await screen.findByRole("heading", { name: "Link revoked" });
  expect(document.activeElement).toBe(title);
  expect(linkField()).toBeNull();
  expect(nameField().value).toBe("");
  button("Get my link");
});

it.each([
  ["an error", () => Promise.resolve(fail(500))],
  ["no connection", () => Promise.reject(new TypeError())],
])("keeps the link on the page when revoking ends with %s", async (_, call) => {
  await getLink();
  api.DELETE.mockImplementation(call);
  fireEvent.click(button("Revoke link"));
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /may still work/,
  );
  expect(linkField()).toBeTruthy();
});

it("never starts a session on a 401 and does not claim that the link is gone", async () => {
  await getLink();
  api.DELETE.mockResolvedValue(fail(401, "session_required"));
  fireEvent.click(button("Revoke link"));
  await screen.findByText(/no longer connected/);
  expect(linkField()).toBeTruthy();
  cleanup();

  api.POST.mockResolvedValue(fail(401, "session_required"));
  render(<SharePassport />);
  fireEvent.click(button("Get my link"));
  await screen.findByText(/no longer connected/);
  expect(api.POST.mock.calls.map(([path]) => path)).toEqual([
    "/me/passport",
    "/me/passport",
  ]);
});

it("keeps the name after an error and can try again", async () => {
  api.POST.mockRejectedValueOnce(new TypeError()).mockResolvedValue(ok("Ann"));
  render(<SharePassport />);
  type("Ann");
  fireEvent.click(button("Get my link"));
  await screen.findByText(/Couldn’t get your link/);
  fireEvent.click(button("Get my link"));
  await screen.findByRole("heading", { name: "Your link is ready" });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(body(1)).toEqual({ name: "Ann" });
});

it("stores the token nowhere", async () => {
  const store = vi.spyOn(Storage.prototype, "setItem");
  await getLink();
  expect(store).not.toHaveBeenCalled();
  expect(document.cookie).toBe("");
  store.mockRestore();
});

it("ignores a second submit and gets a fresh address after revocation", async () => {
  api.POST.mockResolvedValueOnce(ok());
  render(<SharePassport />);
  expect(nameField().autocomplete).toBe("off");
  const get = button("Get my link");
  fireEvent.click(get);
  fireEvent.click(get);
  await screen.findByRole("link", { name: "Open page" });
  expect(api.POST).toHaveBeenCalledTimes(1);
  api.DELETE.mockResolvedValue({
    response: new Response(null, { status: 204 }),
  });
  fireEvent.click(button("Revoke link"));
  await screen.findByText("Link revoked");
  api.POST.mockResolvedValue({ ...ok(), data: { token: "fresh", name: null } });
  fireEvent.click(button("Get my link"));
  await screen.findByRole("link", { name: "Open page" });
  expect(linkField()!.value).toBe(window.location.origin + "/p/fresh");
  expect(screen.queryByText("Link revoked")).toBeNull();
});
