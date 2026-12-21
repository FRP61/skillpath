import { useRef, useState, type FormEvent } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { useSession, withSessionRetry } from "@/features/session/useSession";

function errorMessage(response: Response) {
  switch (response.status) {
    case 422:
      return "Check your goal and experience level, then try again.";
    case 502:
      return "We couldn't build your skill map. Please try again.";
    case 503: {
      const delay = response.headers.get("Retry-After")?.trim();
      return delay && /^\d+$/.test(delay)
        ? `The service is busy. Please try again in ${delay} ${delay === "1" ? "second" : "seconds"}.`
        : "The service is busy. Please try again later.";
    }
    case 401:
      return "We couldn't start a session. Allow cookies and try again.";
    default:
      return "We couldn't save your goal. Please try again.";
  }
}

export function GoalForm({ onCreated }: { onCreated(goalId: string): void }) {
  const { ready } = useSession();
  const [text, setText] = useState("");
  const [level, setLevel] =
    useState<components["schemas"]["GoalCreate"]["level"]>("beginner");
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const goal = text.trim();
  const length = Array.from(goal).length;
  const invalid = length < 3 || length > 200;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || pending || !ready) return;
    if (invalid) {
      setError("Enter a goal between 3 and 200 characters.");
      return;
    }
    setError("");
    submitting.current = true;
    setPending(true);
    try {
      const result = await withSessionRetry(() =>
        api.POST("/goals", { body: { text: goal, level } }),
      );
      if (result.data) onCreated(result.data.goal_id);
      else setError(errorMessage(result.response));
    } catch {
      setError("Check your internet connection and try again.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6">
      <div className="grid gap-2">
        <label htmlFor="goal" className="font-bold">
          Your learning goal
        </label>
        <input
          id="goal"
          className="rounded-action border-2 border-brand p-4 min-w-0 focus-visible:outline-4 focus-visible:outline-offset-2"
          placeholder="Become a computer vision engineer"
          value={text}
          disabled={pending}
          onChange={(event) => {
            setText(event.target.value);
            setError("");
          }}
          aria-invalid={!!error && invalid}
          aria-describedby="goal-help"
        />
        <span id="goal-help" className="text-sm">
          3 to 200 characters
        </span>
      </div>
      <fieldset disabled={pending} className="grid gap-3">
        <legend className="mb-3 font-bold">Your experience</legend>
        {(["beginner", "some"] as const).map((value) => (
          <label key={value} className="flex items-center gap-3 cursor-pointer">
            <input
              type="radio"
              name="level"
              value={value}
              checked={level === value}
              onChange={() => {
                setLevel(value);
                setError("");
              }}
              className="size-5 accent-brand focus-visible:outline-4 focus-visible:outline-offset-2"
            />
            {value === "beginner" ? "Beginner" : "Some experience"}
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="font-semibold text-red-800">
          {error}
        </p>
      )}
      <Button type="submit" disabled={!ready || pending}>
        {pending ? "Building your map…" : "Create my skill map"}
      </Button>
      {pending && <p role="status">This may take 20 seconds or longer.</p>}
    </form>
  );
}
