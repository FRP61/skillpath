import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { Textarea } from "@/components/ui/textarea";
import type { AiError } from "./aiError";

/** A longer text for the AI to review. The text stays in the field after sending. */
export function AnswerForm({
  label,
  min,
  max,
  value,
  onValue,
  onSubmit,
  submitLabel,
  submitVariant,
  busy,
  busyText,
  disabled = false,
  error,
  code = false,
  children,
}: {
  label: string;
  min: number;
  max: number;
  value: string;
  onValue(value: string): void;
  /** Gets the trimmed text, only when its length is right. */
  onSubmit(text: string): void;
  submitLabel: string;
  submitVariant?: "primary" | "secondary";
  busy: boolean;
  busyText: string;
  disabled?: boolean;
  error?: AiError;
  /** Monospaced, without spell checking. */
  code?: boolean;
  /** More fields above the text. */
  children?: ReactNode;
}) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [invalid, setInvalid] = useState(false);
  const text = value.trim();
  // Counted as the server does: an emoji is one character.
  const length = Array.from(text).length;
  const off = busy || disabled;
  const message = invalid
    ? `Write between ${min} and ${max.toLocaleString("en")} characters.`
    : error?.message;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (off) return;
        if (length < min || length > max) {
          setInvalid(true);
          field.current?.focus();
        } else onSubmit(text);
      }}
    >
      {children}
      <div className="space-y-3">
        <label className="block text-muted" htmlFor={id}>
          {label}
        </label>
        <Textarea
          ref={field}
          id={id}
          dir={code ? "ltr" : "auto"}
          className={code ? "min-h-40 font-mono text-sm" : "min-h-40"}
          spellCheck={!code}
          autoCapitalize={code ? "off" : undefined}
          value={value}
          readOnly={busy}
          aria-invalid={invalid}
          aria-describedby={id + "-help"}
          onChange={(event) => {
            onValue(event.target.value);
            setInvalid(false);
          }}
        />
      </div>
      {message && <ErrorMessage>{message}</ErrorMessage>}
      {busy && <Loading>{busyText}</Loading>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          id={id + "-help"}
          className="text-sm text-muted tabular-nums"
        >{`${length.toLocaleString("en")} characters (${min}–${max.toLocaleString("en")})`}</span>
        {/* Not `disabled`: the browser would drop the focus while the AI is working. */}
        <Button type="submit" variant={submitVariant} aria-disabled={off}>
          {error?.retry && !invalid ? "Try again" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
