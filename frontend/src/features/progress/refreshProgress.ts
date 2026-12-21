import type { QueryClient } from "@tanstack/react-query";

export async function refreshProgress(client: QueryClient) {
  // An in-flight first read can still belong to a guest or predate an XP award.
  const filter = { queryKey: ["progress"] };
  await client.cancelQueries(filter);
  await client.invalidateQueries(filter);
}
