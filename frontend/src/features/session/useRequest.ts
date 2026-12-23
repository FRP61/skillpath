import { useEffect, useRef, useState } from "react";
import { withSessionRetry } from "./useSession";

/** One request at a time, started by a click. A cancelled one never reports back. */
export function useRequest() {
  const [busy, setBusy] = useState(false);
  const current = useRef<AbortController | null>(null);

  function abort() {
    current.current?.abort();
    current.current = null;
  }
  useEffect(() => abort, []);

  /** `done` gets nothing when the server could not be reached. */
  async function send<T extends { response: Response; error?: unknown }>(
    call: (signal: AbortSignal) => Promise<T>,
    done: (result?: T) => void,
  ) {
    // A ref, not `busy`: a second click can come before the re-render.
    if (current.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    current.current = controller;
    setBusy(true);
    let result: T | undefined;
    try {
      result = await withSessionRetry(() => call(signal), signal);
    } catch {
      // No connection, or cancelled.
    }
    if (signal.aborted) return;
    current.current = null;
    setBusy(false);
    done(result);
  }

  function cancel() {
    abort();
    setBusy(false);
  }
  return { busy, send, cancel };
}
