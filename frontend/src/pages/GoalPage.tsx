import { lazy, Suspense, useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { withSessionRetry } from "@/features/session/useSession";
const SkillMap = lazy(() => import("@/features/roadmap/SkillMap"));
async function loadRoadmap(id: string) {
  const { data, response } = await withSessionRetry(() =>
    api.GET("/goals/{goal_id}/roadmap", { params: { path: { goal_id: id } } }),
  );
  if (!data) throw response;
  return data;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorMessage(error: unknown) {
  if (error instanceof Response) {
    if (error.status === 401)
      return "We couldn't start a session. Make sure cookies are allowed.";
    if (error.status === 503) {
      const value = error.headers.get("Retry-After") ?? "";
      const seconds = Number(value);
      if (/^\d+$/.test(value) && Number.isSafeInteger(seconds) && seconds > 0) {
        return (
          "Service unavailable. Try again in " +
          seconds +
          (seconds === 1 ? " second." : " seconds.")
        );
      }
      return "Service unavailable. Try again in a moment.";
    }
  }
  return "Couldn’t load your skill map. Check your connection and try again.";
}

export function GoalPage() {
  const { id = "" } = useParams();
  const valid = uuid.test(id);
  const [selected, setSelected] = useState<string>();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["roadmap", id],
    queryFn: () => loadRoadmap(id),
    enabled: valid,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const skill = data?.skills.find((s) => s.id === selected);
  const missing =
    !valid || (error instanceof Response && [404, 422].includes(error.status));
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6 text-ink">
      <Link
        to="/"
        className="font-bold text-brand underline focus-visible:outline-2"
      >
        Back home
      </Link>
      {data ? (
        <>
          <h1 className="text-3xl font-bold wrap-anywhere">{data.goal}</h1>
          {data.skills.length ? (
            <Suspense fallback={<p role="status">Loading your skill map…</p>}>
              <SkillMap key={id} skills={data.skills} onSelect={setSelected} />
            </Suspense>
          ) : (
            <p>No skills yet for this goal.</p>
          )}
          <div aria-live="polite">
            {skill && (
              <section className="rounded-panel bg-lilac p-6 wrap-anywhere">
                <h2 className="text-xl font-bold">{skill.name}</h2>
                <p>{skill.description}</p>
                {skill.status !== "locked" && (
                  <Link
                    className="mt-4 inline-block rounded-action bg-brand px-5 py-3 font-bold text-white"
                    to={`/skills/${skill.id}`}
                  >
                    Open lesson
                  </Link>
                )}
              </section>
            )}
          </div>
        </>
      ) : missing ? (
        <h1 role="alert">Goal not found</h1>
      ) : isPending ? (
        <p role="status">Loading your skill map…</p>
      ) : (
        <div role="alert">
          <p>{errorMessage(error)}</p>
          <button
            className="mt-4 rounded-action bg-brand px-5 py-3 font-bold text-white focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </div>
      )}
    </main>
  );
}
