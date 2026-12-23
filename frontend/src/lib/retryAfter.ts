/** When a busy server asks to come back: "in 37 seconds", or "later" without a usable header. */
export function retryAfter(response: Response) {
  const value = response.headers.get("Retry-After") ?? "";
  const seconds = /^\d+$/.test(value) ? Number(value) : 0;
  if (!seconds) return "later";
  const [count, unit] =
    seconds < 60 ? [seconds, "second"] : [Math.ceil(seconds / 60), "minute"];
  return `in ${count} ${unit}${count === 1 ? "" : "s"}`;
}
