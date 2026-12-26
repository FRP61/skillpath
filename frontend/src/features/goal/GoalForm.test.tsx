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
const course = (name: RegExp) =>
  screen.getByRole<HTMLInputElement>("radio", { name });
const pick = (name: RegExp) => fireEvent.click(course(name));
const posting = () => screen.queryByLabelText("Job posting (optional)");
const type = (field: HTMLElement, value: string) =>
  fireEvent.change(field, { target: { value } });
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

it("offers the eight courses as one choice, none picked at first", () => {
  render(<Form />);
  const list = within(
    screen.getByRole("radiogroup", { name: "Pick a course" }),
  );
  const radios = list.getAllByRole<HTMLInputElement>("radio");
  expect(radios.map((radio) => radio.value)).toEqual([
    "Computer Vision Engineer",
    "Learn Python programming",
    "Learn microeconomics",
    "Learn introductory biology",
    "Learn introductory psychology",
    "Learn statistics for data science",
    "Learn algorithms",
    "Learn SQL databases",
  ]);
  expect(radios.some((radio) => radio.checked)).toBe(false);
  expect(screen.queryByRole("textbox")).toBeNull();
});

it.each([
  [/^Computer vision/, "Computer Vision Engineer"],
  [/^Python/, "Learn Python programming"],
  [/^Economics/, "Learn microeconomics"],
  [/^Biology/, "Learn introductory biology"],
  [/^Psychology/, "Learn introductory psychology"],
  [/^Statistics/, "Learn statistics for data science"],
  [/^Algorithms/, "Learn algorithms"],
  [/^Databases/, "Learn SQL databases"],
])("the course %s sends its own goal", (name, goal) => {
  render(<Form />);
  expect(course(name).value).toBe(goal);
});

it.each(["Take the level test", "Skip the test"])(
  "%s asks for a course first and moves to the list",
  (button) => {
    render(<Form />);
    const list = screen.getByRole("radiogroup", { name: "Pick a course" });
    click(button);
    expect(screen.getByRole("alert").textContent).toBe("Pick a course.");
    expect(list.getAttribute("aria-invalid")).toBe("true");
    expect(list.getAttribute("aria-required")).toBe("true");
    const described = list
      .getAttribute("aria-describedby")!
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toContain("Pick a course.");
    expect(document.activeElement).toBe(course(/Computer vision/));
    pick(/Economics/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(list.getAttribute("aria-invalid")).toBe("false");
    expect(onTest).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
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
  pick(/Algorithms/);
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

it("keeps an invalid posting and its error when another course is picked", () => {
  render(<Form saved="Too short" />);
  pick(/Algorithms/);
  click("Skip the test");
  expect(screen.getByRole("alert").textContent).toMatch(/40.*4,000/);
  pick(/Biology/);
  expect(course(/Biology/).checked).toBe(true);
  expect((posting() as HTMLTextAreaElement).value).toBe("Too short");
  expect(posting()?.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("alert").textContent).toMatch(/40.*4,000/);
});
