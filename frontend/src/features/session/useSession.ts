import { api } from "@/api/client";

export function useSession(): { ready: boolean } {
  return { ready: true };
}

let pending: Promise<boolean> | undefined;
let generation = 0;
export const sessionEvents = new EventTarget();

async function createSession() {
  const { response } = await api.POST("/session");
  if (response.ok) {
    generation++;
    sessionEvents.dispatchEvent(new Event("created"));
  }
  return response.ok;
}

export async function withSessionRetry<
  T extends { response: Response; error?: unknown },
>(call: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const startedAt = generation;
  const result = await call();
  signal?.throwIfAborted();
  const { error, response } = result;
  if (
    response.status !== 401 ||
    !error ||
    typeof error !== "object" ||
    !("detail" in error) ||
    error.detail !== "session_required"
  )
    return result;

  // A late 401 may belong to a request sent before another call renewed the cookie.
  if (startedAt === generation) {
    pending ??= createSession().finally(() => {
      pending = undefined;
    });
    if (!(await pending)) return result;
  }
  signal?.throwIfAborted();
  return call();
}
