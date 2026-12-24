// @vitest-environment jsdom
import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GoalForm } from "./GoalForm";

afterEach(cleanup);

const onTest = vi.fn();
const onSkip = vi.fn();
afterEach(() => {
  onTest.mockReset();
  onSkip.mockReset();
});

function Form({ saved = "" }: { saved?: string }) {
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(saved);
  return (
    <GoalForm
      text={text}
      onText={setText}
      posting={posting}
      onPosting={setPosting}
      onTest={onTest}
      onSkip={onSkip}
    />
  );
}
const goal = () =>
  screen.getByLabelText<HTMLInputElement>("Your learning goal");
const posting = () => screen.queryByLabelText("Job posting (optional)");
const type = (field: HTMLElement, value: string) =>
  fireEvent.change(field, { target: { value } });
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

it.each(["Take the level test", "Skip the test"])(
  "%s blocks a goal shorter than 3 or longer than 200 and moves to the field",
  (button) => {
    render(<Form />);
    for (const value of [" ab ", "x".repeat(201)]) {
      type(goal(), value);
      click(button);
      expect(screen.getByRole("alert").textContent).toMatch(/3.*200/);
      expect(goal().getAttribute("aria-invalid")).toBe("true");
      expect(document.activeElement).toBe(goal());
    }
    type(goal(), " abc ");
    expect(screen.queryByRole("alert")).toBeNull();
    click(button);
    expect(onTest.mock.calls.length + onSkip.mock.calls.length).toBe(1);
  },
);

it("opens the job posting on demand and removes it with its text", () => {
  render(<Form />);
  expect(posting()).toBeNull();
  click("Add a job posting (optional)");
  expect(document.activeElement).toBe(posting());
  type(posting()!, "x".repeat(50));
  click("Remove job posting");
  expect(posting()).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Add a job posting (optional)" }),
  );
  click("Add a job posting (optional)");
  expect((posting() as HTMLTextAreaElement).value).toBe("");
});

it("checks the job posting length after trimming and lets an empty one pass", () => {
  render(<Form />);
  type(goal(), "Data analyst");
  click("Add a job posting (optional)");
  for (const value of [" " + "x".repeat(39) + " ", "x".repeat(4001)]) {
    type(posting()!, value);
    click("Take the level test");
    expect(screen.getByRole("alert").textContent).toMatch(/40.*4,000/);
    expect(document.activeElement).toBe(posting());
  }
  expect(onTest).not.toHaveBeenCalled();
  for (const value of ["   ", " " + "x".repeat(40) + " ", "😀".repeat(4000)]) {
    type(posting()!, value);
    click("Take the level test");
  }
  expect(onTest).toHaveBeenCalledTimes(3);
});

it("shows a posting that was typed before", () => {
  render(<Form saved="Junior data analyst" />);
  expect((posting() as HTMLTextAreaElement).value).toBe("Junior data analyst");
  expect(document.activeElement).toBe(document.body);
});

it.each([
  "Computer Vision Engineer",
  "Learn Python programming",
  "Learn linear algebra",
  "Pass my microeconomics exam",
])("the example %s fills the field and sends nothing", (example) => {
  render(<Form />);
  click("Take the level test");
  expect(screen.getByRole("alert")).toBeTruthy();
  goal().blur();

  const examples = within(screen.getByRole("group", { name: "Example goals" }));
  const pressed = () =>
    examples
      .getAllByRole("button", { pressed: true })
      .map((button) => button.textContent);
  expect(examples.getAllByRole("button", { pressed: false })).toHaveLength(4);
  click(example);
  expect(goal().value).toBe(example);
  expect(pressed()).toEqual([example]);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(goal().getAttribute("aria-invalid")).toBe("false");
  // On a phone, focus in the field would open the keyboard.
  expect(document.activeElement).not.toBe(goal());
  expect(onTest).not.toHaveBeenCalled();
  expect(onSkip).not.toHaveBeenCalled();

  click("Take the level test");
  expect(onTest).toHaveBeenCalledTimes(1);
  type(goal(), `${example} fast`);
  expect(examples.queryByRole("button", { pressed: true })).toBeNull();
});

it("keeps an invalid posting and its error when replacing a valid goal", () => {
  render(<Form saved="Too short" />);
  type(goal(), "Data analyst");
  click("Skip the test");
  expect(screen.getByRole("alert").textContent).toMatch(/40.*4,000/);
  click("Learn linear algebra");
  expect(goal().value).toBe("Learn linear algebra");
  expect((posting() as HTMLTextAreaElement).value).toBe("Too short");
  expect(posting()?.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("alert").textContent).toMatch(/40.*4,000/);
});

it("names the subjects the videos cover", () => {
  render(<Form />);
  expect(
    screen.getByText(
      "Videos come from university courses on Python, computer vision and machine learning, linear algebra, algorithms, SQL, statistics, economics, psychology and biology. For other goals a video may not fit.",
    ),
  ).toBeTruthy();
});
