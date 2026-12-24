/** Loads data in the time zone of the browser, or in UTC if the server does not know that zone. */
export async function withTimeZone<
  T extends { response: Response; error?: { detail?: unknown } },
>(load: (tz: string) => Promise<T>, signal: AbortSignal): Promise<T> {
  const result = await load(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  if (
    result.response.status !== 400 ||
    result.error?.detail !== "invalid_time_zone"
  )
    return result;
  signal.throwIfAborted();
  return load("UTC");
}
