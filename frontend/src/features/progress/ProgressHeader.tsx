import { useEffect } from "react";
import { sessionEvents } from "@/features/session/useSession";
import { refreshProgress } from "./refreshProgress";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Flame } from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/ui/logo";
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
  const stats = isError ? null : data;
  const total = stats ? stats.xp_into_level + stats.xp_for_next_level : 0;
  return (
    <header className="mx-auto w-full max-w-6xl px-6">
      <div className="flex min-h-18 flex-wrap items-center justify-between gap-x-10 gap-y-3 border-b border-line py-4">
        <Link
          to="/start"
          className="inline-flex min-h-11 items-center rounded-sm"
        >
          <Logo />
        </Link>
        {stats && (
          <div className="flex min-w-0 grow flex-wrap items-center gap-3 text-sm whitespace-nowrap tabular-nums sm:max-w-lg sm:gap-5 sm:text-base">
            <span>Level {stats.level}</span>
            <Progress
              className="min-w-8 flex-1"
              aria-label="Progress to next level"
              aria-valuetext={stats.xp_into_level + " of " + total + " XP"}
              value={total > 0 ? (100 * stats.xp_into_level) / total : 0}
            />
            <span>{stats.xp} XP</span>
            <span className="flex items-center gap-2 border-l border-field pl-3 sm:pl-5">
              <Flame aria-hidden="true" size={20} strokeWidth={1.75} />
              <span>{stats.streak_days}-day streak</span>
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
