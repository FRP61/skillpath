// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AnswerForm } from "./AnswerForm";

afterEach(cleanup);

const submit = vi.fn();
function Form(props: Partial<Parameters<typeof AnswerForm>[0]>) {
  const [value, setValue] = useState("");
  return (
    <AnswerForm
      label="Your answer"
      min={3}
      max={5}
      value={value}
      onValue={setValue}
      onSubmit={submit}
      submitLabel="Send"
      busy={false}
      busyText="Checking…"
      {...props}
    />
  );
}
afterEach(() => submit.mockReset());

it("counts trimmed characters as the server does and refuses a wrong length", () => {
  render(<Form />);
  const field = screen.getByLabelText<HTMLTextAreaElement>("Your answer");
  fireEvent.change(field, { target: { value: "  a😀  " } });
  screen.getByText("2 characters (3–5)");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toBe(
    "Write between 3 and 5 characters.",
  );
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(field);

  fireEvent.change(field, { target: { value: " a😀b " } });
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(submit).toHaveBeenCalledExactlyOnceWith("a😀b");
});
it("keeps the button focusable and sends nothing while busy", () => {
  const { rerender } = render(<Form />);
  fireEvent.change(screen.getByLabelText("Your answer"), {
    target: { value: "abcd" },
  });
  const button = screen.getByRole("button", { name: "Send" });
  button.focus();
  rerender(<Form busy />);
  expect(document.activeElement).toBe(button);
  expect(button.getAttribute("aria-disabled")).toBe("true");
  screen.getByText("Checking…");
  fireEvent.click(button);
  expect(submit).not.toHaveBeenCalled();
});
it("offers a retry only when it can help", () => {
  const { rerender } = render(
    <Form error={{ message: "Offline", retry: true }} />,
  );
  screen.getByRole("button", { name: "Try again" });
  rerender(<Form error={{ message: "Locked", retry: false }} />);
  screen.getByRole("button", { name: "Send" });
  expect(screen.getByRole("alert").textContent).toBe("Locked");
});
