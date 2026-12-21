import { useEffect, useState } from "react";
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
  return (
    <aside className="pointer-events-none fixed inset-x-4 bottom-6 z-50 mx-auto max-w-md rounded-panel border-2 border-brand bg-white p-5 text-ink shadow-panel">
      <div role="status" aria-live="polite">
        {phase === "waiting" ? (
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="size-8 shrink-0 rounded-full border-4 border-lilac border-t-brand motion-safe:animate-spin"
            />
            <div>
              <p className="font-bold">The server is waking up</p>
              <p>This usually takes up to a minute.</p>
            </div>
          </div>
        ) : (
          <p className="font-bold">
            We couldn’t reach the server. Check your connection and try again.
          </p>
        )}
      </div>
      {phase === "timeout" && (
        <button
          type="button"
          className="pointer-events-auto mt-3 rounded-action bg-brand px-5 py-3 font-bold text-white focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
          onClick={() => {
            setPhase("hidden");
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
      )}
    </aside>
  );
}
