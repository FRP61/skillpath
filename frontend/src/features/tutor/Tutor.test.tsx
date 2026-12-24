// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const id = "e3481d32-ef94-48de-9339-91303a84dd7d";
const video = {
  id: "a",
  youtube_id: "abcdefghijk",
  title: "Vectors",
  source_name: "MIT",
};
const next = { ...video, id: "b", title: "Next", youtube_id: "ABCDEFGHIJK" };
const answer = {
  answer: "Example [2, 9]",
  from_source: true,
  citations: [
    { number: 2, start_seconds: 754, end_seconds: 760, quote: "Inner product" },
  ],
};
const post = vi.fn<(request: Request) => Promise<Response>>();
const seek = vi.fn();
let ready: (() => void) | undefined;
let fail: (() => void) | undefined;
async function open() {
  ready = fail = undefined;
  vi.stubGlobal("YT", {
    Player: class {
      constructor(
        _: unknown,
        options: { events: { onReady: () => void; onError: () => void } },
      ) {
        ready = options.events.onReady;
        fail = options.events.onError;
      }
      seekTo = seek;
      playVideo = vi.fn();
      destroy = vi.fn();
    },
  });
  vi.stubGlobal(
    "Request",
    class extends Request {
      constructor(input: string, init?: RequestInit) {
        super(new URL(input, location.origin), init);
      }
    },
  );
  let selected = video;
  vi.stubGlobal("fetch", async (r: Request) => {
    if (r.url.endsWith("/tutor")) return post(r);
    if (r.url.endsWith("/suggest")) return Response.json({ videos: [next] });
    if (r.method === "PUT") selected = next;
    return Response.json({ skill_status: "open", video: selected });
  });
  const { LessonPage } = await import("@/pages/LessonPage");
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/skills/" + id]}>
        <Routes>
          <Route path="/skills/:skillId" element={<LessonPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole("textbox", { name: "Your question" });
  return view;
}
function ask(value = "Why?") {
  const field = screen.getByRole("textbox", { name: "Your question" });
  fireEvent.change(field, { target: { value } });
  const count = post.mock.calls.length;
  expect(fireEvent.keyDown(field, { key: "Enter", shiftKey: true })).toBe(true);
  expect(post).toHaveBeenCalledTimes(count);
  act(() => {
    fireEvent.keyDown(field, { key: "Enter" });
    fireEvent.submit(field.closest("form")!);
  });
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  post.mockReset();
  seek.mockClear();
  // The chosen answer language lives in module memory.
  vi.resetModules();
});
it("posts once, loads the player on the first jump and seeks from either control", async () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("UK-UA");
  post.mockResolvedValueOnce(Response.json(answer));
  await open();
  ask("  Why? ");
  const buttons = await screen.findAllByRole("button", {
    name: /Jump to 12:34/,
  });
  expect(post).toHaveBeenCalledOnce();
  const request = post.mock.calls[0]![0];
  expect(request.method).toBe("POST");
  expect(request.url).toContain("/skills/" + id + "/tutor");
  expect(await request.json()).toEqual({ question: "Why?", language: "uk" });
  expect(buttons).toHaveLength(2);
  expect(buttons[0]!.getAttribute("aria-label")).toBe("[2] Jump to 12:34");
  fireEvent.click(buttons[0]!);
  await waitFor(() => expect(ready).toBeTruthy());
  expect(seek).not.toHaveBeenCalled();
  act(() => ready!());
  expect(seek).toHaveBeenCalledExactlyOnceWith(754, true);
  for (const button of buttons) fireEvent.click(button);
  expect(seek).toHaveBeenCalledTimes(3);
});
it.each([true, false])(
  "labels an answer as AI-generated when from_source is %s",
  async (from_source) => {
    post.mockResolvedValueOnce(Response.json({ ...answer, from_source }));
    await open();
    expect(screen.queryByText(/AI tutor/)).toBeNull();
    ask();
    const label = await screen.findByText("AI tutor. It can make mistakes.");
    expect(screen.getByRole("article").contains(label)).toBe(true);
  },
);
it("checks trimmed code points and suppresses unsupported sources", async () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("ja-JP");
  post.mockResolvedValueOnce(Response.json({ ...answer, from_source: false }));
  await open();
  ask("  😀a ");
  ask("a".repeat(501));
  expect(post).not.toHaveBeenCalled();
  ask("😀".repeat(500));
  await screen.findByText("Not from the video");
  expect(await post.mock.calls[0]![0].json()).toMatchObject({ language: "en" });
  expect(screen.queryByText(/12:34|Inner product/)).toBeNull();
  expect(screen.queryByRole("button", { name: /Jump/ })).toBeNull();
});
it.each([
  { isComposing: true, keyCode: 13 },
  { isComposing: false, keyCode: 229 },
])("ignores IME confirmation %j", async (event) => {
  await open();
  const field = screen.getByRole("textbox", { name: "Your question" });
  fireEvent.change(field, { target: { value: "Example" } });
  expect(fireEvent.keyDown(field, { key: "Enter", ...event })).toBe(true);
  expect(post).not.toHaveBeenCalled();
});
it("reports a second 401 after renewing the session once", async () => {
  post.mockImplementation(async () =>
    Response.json({ detail: "session_required" }, { status: 401 }),
  );
  await open();
  ask();
  expect((await screen.findByRole("alert")).textContent).toMatch(/cookies/);
  expect(post).toHaveBeenCalledTimes(2);
  expect(screen.getByDisplayValue("Why?")).toBeTruthy();
});
it.each([
  [429, "60", "rate_limited", /1 minute/, false],
  [503, "12", "ai_unavailable", /12 seconds/, true],
  [503, "1.5", "ai_unavailable", /moment/, true],
  [502, "", "ai_invalid_output", /answer/i, true],
  [409, "", "no_video_chosen", /choose a video/i, false],
  [409, "", "skill_locked", /locked/i, false],
  [404, "", "skill_not_found", /not found/i, false],
  [
    422,
    "",
    [{ loc: ["body", "question"], msg: "Too short", type: "string_too_short" }],
    /question/i,
    false,
  ],
  [
    500,
    "",
    "internal_error",
    /Couldn't get an answer. Please try again./,
    true,
  ],
  [
    409,
    "",
    "unknown_conflict",
    /Couldn't get an answer. Please try again./,
    true,
  ],
] as const)(
  "handles %i with delay %s",
  async (status, delay, detail, message, retry) => {
    post.mockResolvedValueOnce(
      Response.json({ detail }, { status, headers: { "Retry-After": delay } }),
    );
    await open();
    ask();
    expect((await screen.findByRole("alert")).textContent).toMatch(message);
    expect(screen.getByDisplayValue("Why?")).toBeTruthy();
    expect(!!screen.queryByText("Try again")).toBe(retry);
  },
);
it("keeps the question after a network error and retries on click", async () => {
  post
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(Response.json(answer));
  await open();
  ask();
  await screen.findByText(/connection/);
  fireEvent.click(screen.getByText("Try again"));
  await screen.findByText(/Example/);
  expect(post).toHaveBeenCalledTimes(2);
});
it("clears history and aborts stale answers on video changes and navigation", async () => {
  let finish!: (r: Response) => void;
  post.mockResolvedValueOnce(Response.json(answer)).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = await open();
  ask();
  await screen.findByText(/Example/);
  ask("More?");
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  fireEvent.click(screen.getByText("Choose another video"));
  fireEvent.click(await screen.findByRole("button", { name: "Choose Next" }));
  await screen.findByText("Choose another video");
  // "Choose another video" is also on screen while the change is still saving,
  // so wait for the old tutor to be removed, which aborts its request.
  await waitFor(() => expect(post.mock.calls[1]![0].signal.aborted).toBe(true));
  await act(async () => finish(Response.json(answer)));
  expect(screen.queryByText(/Example/)).toBeNull();
  ask();
  await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
  view.unmount();
  expect(post.mock.calls[2]![0].signal.aborted).toBe(true);
  await act(async () => finish(Response.json(answer)));
});
it("shows the player on a jump, but stays at the link when it cannot play", async () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  try {
    post.mockResolvedValueOnce(Response.json(answer));
    const { container } = await open();
    ask();
    const [chip] = await screen.findAllByRole("button", { name: /12:34/ });
    fireEvent.click(chip!);
    expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: "nearest" });
    expect(scroll.mock.contexts[0]).toBe(
      container.querySelector('[data-slot="player"]'),
    );
    await waitFor(() => expect(fail).toBeTruthy());
    act(() => fail!());
    screen.getByRole("link", { name: /12:34/ });
    fireEvent.click(chip!);
    expect(scroll).toHaveBeenCalledOnce();
  } finally {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
});
it("keeps the tutor live region available before the first answer", async () => {
  post.mockResolvedValueOnce(Response.json(answer));
  await open();
  const region = screen
    .getByText("Ask the tutor")
    .parentElement!.querySelector('[aria-live="polite"]')!;
  expect(region.classList.contains("empty:hidden")).toBe(false);
  ask();
  expect(region.contains(await screen.findByRole("article"))).toBe(true);
});
const picker = () =>
  screen.getByRole<HTMLSelectElement>("combobox", { name: "Answer language" });
const pick = (value: string) =>
  fireEvent.change(picker(), { target: { value } });
const sentLanguages = () =>
  Promise.all(
    post.mock.calls.map(async ([request]) => (await request.json()).language),
  );
it("lists the 12 answer languages by their own names", async () => {
  await open();
  const options = [...picker().options];
  expect(options.map((o) => [o.value, o.lang, o.text])).toEqual([
    ["en", "en", "English"],
    ["uk", "uk", "Українська"],
    ["ru", "ru", "Русский"],
    ["es", "es", "Español"],
    ["de", "de", "Deutsch"],
    ["fr", "fr", "Français"],
    ["pt", "pt", "Português"],
    ["pl", "pl", "Polski"],
    ["tr", "tr", "Türkçe"],
    ["zh", "zh", "中文"],
    ["hi", "hi", "हिन्दी"],
    ["ar", "ar", "العربية"],
  ]);
  const hint = document.getElementById(
    picker().getAttribute("aria-describedby")!,
  );
  expect(hint?.textContent).toMatch(/video and its quotes stay as they are/);
});
it.each([
  ["zh-TW", "zh"],
  ["", "en"],
  ["pt-BR", "pt"],
  ["ja-JP", "en"],
])("starts from the browser language %s as %s", async (browser, expected) => {
  vi.spyOn(navigator, "language", "get").mockReturnValue(browser);
  await open();
  expect(picker().value).toBe(expected);
});
it("sends the chosen language with a question and with its retry", async () => {
  post
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(Response.json(answer))
    .mockResolvedValueOnce(Response.json({ ...answer, answer: "Second" }));
  await open();
  pick("de");
  ask();
  fireEvent.click(await screen.findByText("Try again"));
  const first = await screen.findByText(/Example/);
  pick("pl");
  expect(first.isConnected).toBe(true);
  expect(post).toHaveBeenCalledTimes(2);
  ask();
  await screen.findByText("Second");
  expect(await sentLanguages()).toEqual(["de", "de", "pl"]);
});
it("keeps the chosen language when the lesson is opened again", async () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
  post.mockResolvedValueOnce(Response.json(answer));
  const view = await open();
  pick("fr");
  view.unmount();
  await open();
  expect(picker().value).toBe("fr");
  ask();
  await screen.findByText(/Example/);
  expect(await sentLanguages()).toEqual(["fr"]);
});
it.each([
  ["ar", "RAG هي طريقة", "rtl"],
  ["ar", "Please ask about the lecture.", "auto"],
  ["en", "The word هي means she", "auto"],
])("asked in %s, shows %j with dir=%s", async (language, text, dir) => {
  post.mockResolvedValueOnce(
    Response.json({ answer: text, from_source: false, citations: [] }),
  );
  await open();
  pick(language);
  ask();
  const shown = await screen.findByText(text);
  // Another choice must not touch an answer that is already on screen.
  pick("en");
  expect(shown.getAttribute("dir")).toBe(dir);
});

it("keeps the submitted language when the picker changes mid-request", async () => {
  let finish!: (response: Response) => void;
  post.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  await open();
  pick("ar");
  ask();
  pick("fr");
  finish(Response.json({ ...answer, answer: "RAG هي طريقة [2]" }));
  const shown = await screen.findByText(/RAG/);
  expect(shown.lang).toBe("ar");
  expect(shown.dir).toBe("rtl");
  const chip = shown.querySelector("button");
  expect(chip?.dir).toBe("ltr");
  expect(chip?.lang).toBe("en");
  expect(screen.getByText("Inner product").dir).toBe("auto");
  expect(picker().value).toBe("fr");
  expect(await sentLanguages()).toEqual(["ar"]);
});

it("uses the current choice for a manual retry after an error", async () => {
  post
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(Response.json(answer));
  await open();
  pick("en");
  ask();
  const retry = await screen.findByText("Try again");
  pick("fr");
  fireEvent.click(retry);
  expect((await screen.findByText(/Example/)).lang).toBe("fr");
  expect(await sentLanguages()).toEqual(["en", "fr"]);
});
