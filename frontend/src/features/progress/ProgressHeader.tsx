import { useEffect } from "react";
import { sessionEvents } from "@/features/session/useSession";
import { refreshProgress } from "./refreshProgress";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Progress } from "@/components/ui/progress";

export function ProgressHeader() {
  const client = useQueryClient();
  useEffect(() => {
    const refresh = () => void refreshProgress(client);
    sessionEvents.addEventListener("created", refresh);
    return () => sessionEvents.removeEventListener("created", refresh);
  }, [client]);
  const { data, isError } = useQuery({
    queryKey: ["progress"],
    retry: false,
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      const load = (tz: string) =>
        api.GET("/me/progress", { params: { query: { tz } }, signal });
      let result = await load(
        Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      );
      if (
        result.response.status === 400 &&
        result.error?.detail === "invalid_time_zone"
      ) {
        signal.throwIfAborted();
        result = await load("UTC");
      }
      return result.data ?? null;
    },
  });
  if (!data || isError) return null;
  const total = data.xp_into_level + data.xp_for_next_level;
  return (
    <header className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 px-6 pt-5 text-sm text-ink tabular-nums">
      <strong>Level {data.level}</strong>
      <span>{data.xp} XP</span>
      <Progress
        className="h-2 min-w-24 flex-1"
        aria-label="Progress to next level"
        aria-valuetext={data.xp_into_level + " of " + total + " XP"}
        value={(100 * data.xp_into_level) / total}
      />
      <span>{data.streak_days}-day streak</span>
    </header>
  );
}
