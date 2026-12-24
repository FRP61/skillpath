import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Button, buttonStyles } from "@/components/ui/button";
import { ErrorMessage, Loading, NotFound } from "@/components/ui/message";
import { StepHeading } from "@/components/ui/step-heading";
import { RetakeTest } from "@/features/level-test/RetakeTest";
import { useLevelTest } from "@/features/level-test/useLevelTest";
import { Placement } from "@/features/placement/Placement";
import { usePlacement } from "@/features/placement/usePlacement";
import { SkillDetails } from "@/features/roadmap/SkillDetails";
import { SkillRoute } from "@/features/roadmap/SkillRoute";
import { initialSkill } from "@/features/roadmap/requirements";
import { withSessionRetry } from "@/features/session/useSession";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { usePageTitle } from "@/lib/usePageTitle";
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
  // The key drops an unfinished test when another map opens.
  return <GoalMap key={id} id={id} />;
}

function GoalMap({ id }: { id: string }) {
  const navigate = useNavigate();
  const valid = uuid.test(id);
  const [picked, setPicked] = useState<{ id: string; pointer: boolean }>();
  const pick = (id: string, pointer: boolean) => setPicked({ id, pointer });
  const narrow = useMediaQuery("(width < 40rem)");
  const details = useRef<HTMLDivElement>(null);
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["roadmap", id],
    queryFn: () => loadRoadmap(id),
    enabled: valid,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  usePageTitle(data?.goal);
  const retake = useLevelTest(data?.goal ?? "");
  const placement = usePlacement(id);
  // Undefined until the first test, so a freshly opened map does not take the focus.
  const [view, setView] = useState<"map" | "retake" | "placement">();
  // Match the layout: only the first occurrence of each id is visible.
  const skills = (data?.skills ?? []).filter(
    (skill, i, all) => all.findIndex((s) => s.id === skill.id) === i,
  );
  const selected =
    skills.find((s) => s.id === picked?.id) ?? initialSkill(skills);
  const completed = skills.filter((s) => s.status === "done").length;
  const missing =
    !valid || (error instanceof Response && [404, 422].includes(error.status));
  // The panel can be below the screen, so a pick would seem to do nothing.
  useEffect(() => {
    if (picked?.pointer)
      details.current?.scrollIntoView?.({ block: "nearest" });
  }, [picked]);
  if (data && (view === "retake" || view === "placement"))
    return (
      <main className="mx-auto w-full max-w-6xl grow px-6 pt-8 pb-12">
        <div className="max-w-2xl">
          {view === "retake" ? (
            <RetakeTest
              goal={data.goal}
              test={retake}
              onClose={() => {
                retake.cancel();
                setView("map");
              }}
              onCreated={(goalId) => void navigate("/goals/" + goalId)}
            />
          ) : (
            <Placement
              placement={placement}
              onClose={() => {
                placement.leave();
                setView("map");
              }}
            />
          )}
        </div>
      </main>
    );
  return (
    <main className="mx-auto w-full max-w-6xl grow px-6 pt-8 pb-12">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <Link
          to="/start"
          aria-label="Back to start"
          className="-ml-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-full px-2.5 transition-colors hover:bg-surface"
        >
          <ArrowLeft aria-hidden="true" size={24} strokeWidth={1.75} />
          {!data && <span>Back to start</span>}
        </Link>
        {data && (
          <>
            <StepHeading
              focus={view === "map"}
              className="min-w-0 flex-1 leading-11 text-wrap sm:leading-11"
            >
              {data.goal}
            </StepHeading>
            {skills.length > 0 && (
              <p className="w-full text-muted tabular-nums sm:w-auto sm:leading-11">
                {completed} of {skills.length} skills completed
              </p>
            )}
            {completed < skills.length && !placement.taken && (
              <Button
                variant="secondary"
                className="min-h-11"
                onClick={() => setView("placement")}
              >
                I already know some of this
              </Button>
            )}
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={() => {
                setView("retake");
                retake.start();
              }}
            >
              Retake level test
            </Button>
          </>
        )}
      </div>
      {data ? (
        selected ? (
          <>
            <div className="mt-8 mb-6">
              {narrow ? (
                <SkillRoute
                  skills={skills}
                  selectedId={selected.id}
                  onSelect={pick}
                />
              ) : (
                <Suspense fallback={<Loading>Loading your skill map…</Loading>}>
                  <SkillMap
                    key={id}
                    skills={skills}
                    selectedId={selected.id}
                    onSelect={pick}
                  />
                </Suspense>
              )}
            </div>
            <div
              ref={details}
              aria-live="polite"
              className="scroll-mb-6 border-t border-line pt-8"
            >
              <SkillDetails skill={selected} skills={skills} />
            </div>
          </>
        ) : (
          <div className="mt-8">
            <p className="text-muted">No skills yet for this goal.</p>
            <Link to="/start" className={buttonStyles({ className: "mt-6" })}>
              Set another goal
            </Link>
          </div>
        )
      ) : missing ? (
        <NotFound title="Goal not found">
          Check the link. A goal opens only in the browser that created it.
        </NotFound>
      ) : (
        <div className="mt-8">
          {isPending ? (
            <Loading>Loading your skill map…</Loading>
          ) : (
            <>
              <ErrorMessage>{errorMessage(error)}</ErrorMessage>
              <Button className="mt-6" onClick={() => void refetch()}>
                Try again
              </Button>
            </>
          )}
        </div>
      )}
    </main>
  );
}
