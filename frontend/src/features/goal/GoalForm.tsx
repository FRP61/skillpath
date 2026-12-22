import { useRef, useState, type FormEvent } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Radio } from "@/components/ui/radio";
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
    <form onSubmit={submit} className="grid gap-8">
      <div className="grid gap-3">
        <label htmlFor="goal" className="text-muted">
          Your learning goal
        </label>
        <Input
          id="goal"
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
        <span id="goal-help" className="text-sm text-muted">
          3 to 200 characters
        </span>
      </div>
      <fieldset disabled={pending} className="flex flex-wrap gap-x-10 gap-y-1">
        <legend className="mb-2 text-muted">Your experience</legend>
        {(["beginner", "some"] as const).map((value) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer items-center gap-3"
          >
            <Radio
              name="level"
              value={value}
              checked={level === value}
              onChange={() => {
                setLevel(value);
                setError("");
              }}
            />
            {value === "beginner" ? "Beginner" : "Some experience"}
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="large"
        className="w-full sm:w-fit"
        disabled={!ready || pending}
      >
        {pending ? "Building your map…" : "Create my skill map"}
        {!pending && (
          <ArrowRight aria-hidden="true" size={24} strokeWidth={1.75} />
        )}
      </Button>
      {pending && (
        <p role="status" className="text-muted">
          This may take 20 seconds or longer.
        </p>
      )}
    </form>
  );
}
