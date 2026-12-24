import { waitForServer } from "@/lib/health";

const asleep = [502, 503, 504];

/**
 * For the first request of a returning student: the free server sleeps and needs about
 * a minute. A failed read waits until the server is ready and is sent once more, while
 * WakeScreen tells the student why. Only for reads: a repeated write could count twice.
 */
export async function whenAwake<T extends { response: Response }>(
  read: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), 120000);
  const active = AbortSignal.any([signal, deadline.signal]);
  try {
    try {
      const result = await read(active);
      if (!asleep.includes(result.response.status)) return result;
    } catch {
      // A network failure can also mean the server is waking up.
    }
    active.throwIfAborted();
    const status = await waitForServer(fetch, {
      intervalMs: 2000,
      timeoutMs: 120000,
      signal: active,
    });
    active.throwIfAborted();
    if (status === "timeout") throw new Error("Server unavailable");
    return await read(active);
  } finally {
    clearTimeout(timer);
  }
}
