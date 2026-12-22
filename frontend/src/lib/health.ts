type Options = {
  intervalMs: number;
  timeoutMs: number;
  requestTimeoutMs?: number;
  signal?: AbortSignal;
};

async function probe(fetchFn: typeof fetch, ms: number, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, ms);
  signal?.addEventListener("abort", abort);
  try {
    // Bound the wait even if the transport ignores cancellation.
    const cancelled = new Promise<null>((resolve) =>
      controller.signal.addEventListener("abort", () => resolve(null)),
    );
    const response = await Promise.race([
      fetchFn("/api/ready", { signal: controller.signal, cache: "no-store" }),
      cancelled,
    ]);
    return (
      response?.status === 200 &&
      !response.headers.get("content-type")?.toLowerCase().includes("text/html")
    );
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

export async function waitForServer(
  fetchFn: typeof fetch,
  { intervalMs, timeoutMs, requestTimeoutMs = 15000, signal }: Options,
): Promise<"ready" | "timeout"> {
  const deadline = Date.now() + timeoutMs;
  while (!signal?.aborted && Date.now() < deadline) {
    const ready = await probe(
      fetchFn,
      Math.min(requestTimeoutMs, deadline - Date.now()),
      signal,
    );
    if (signal?.aborted || Date.now() >= deadline) break;
    if (ready) return "ready";
    await new Promise<void>((resolve) => {
      const timer = setTimeout(
        finish,
        Math.min(intervalMs, deadline - Date.now()),
      );
      function finish() {
        clearTimeout(timer);
        signal?.removeEventListener("abort", finish);
        resolve();
      }
      signal?.addEventListener("abort", finish);
    });
  }
  return "timeout";
}
