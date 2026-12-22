import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/message";
import { waitForServer } from "@/lib/health";

export function WakeScreen() {
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"hidden" | "waiting" | "timeout">(
    "hidden",
  );
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => setPhase("waiting"), 3000);
    void waitForServer(fetch, {
      intervalMs: 2000,
      timeoutMs: 120000,
      signal: controller.signal,
    }).then((result) => {
      clearTimeout(timer);
      if (!controller.signal.aborted)
        setPhase(result === "ready" ? "hidden" : "timeout");
    });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  if (phase === "hidden") return null;
  // In the page flow, above the content: a floating box would cover buttons on a phone.
  return (
    <aside className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3">
        <div aria-live="polite" role="status" className="min-w-0">
          {phase === "waiting" ? (
            <div className="flex items-center gap-3">
              <Spinner />
              <p>
                The server is waking up.{" "}
                <span className="text-muted">
                  This usually takes up to a minute.
                </span>
              </p>
            </div>
          ) : (
            <p>
              We couldn’t reach the server. Check your connection and try again.
            </p>
          )}
        </div>
        {phase === "timeout" && (
          <Button
            variant="secondary"
            onClick={() => {
              setPhase("hidden");
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </Button>
        )}
      </div>
    </aside>
  );
}
