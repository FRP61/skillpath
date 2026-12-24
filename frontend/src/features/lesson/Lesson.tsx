import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { components } from "@/api/schema";
import { Explain } from "@/features/explain/Explain";
import { Practice } from "@/features/practice/Practice";
import { usePractice } from "@/features/practice/usePractice";
import { Quiz } from "@/features/quiz/Quiz";
import { Flashcards } from "@/features/review/Flashcards";
import { useDeck } from "@/features/review/useDeck";
import { Tutor } from "@/features/tutor/Tutor";
import { usePageTitle } from "@/lib/usePageTitle";
import { LockedLesson, SkillNotFound } from "./LessonBlocked";
import { LessonHeader, backLink } from "./LessonHeader";
import { LessonVideo } from "./LessonVideo";
import { useLesson } from "./useLesson";
import type { PlayerHandle } from "./YouTubePlayer";

export function Lesson({ id }: { id: string }) {
  const client = useQueryClient();
  const state = useLesson(id);
  const { lesson, busy, missing, retry, run } = state;
  const player = useRef<PlayerHandle>(null);
  // Here and not in their sections, which go away while the video changes.
  const practice = usePractice(id);
  const deck = useDeck(id);
  const [explanation, setExplanation] = useState("");

  // The inactive roadmap can expire while the student watches the video.
  const [back] = useState(() => {
    const map = client
      .getQueriesData<components["schemas"]["RoadmapResponse"]>({
        queryKey: ["roadmap"],
      })
      .find(([, data]) => data?.skills.some((skill) => skill.id === id));
    return backLink(map && String(map[0][1]));
  });
  usePageTitle(lesson?.skill_name);
  if (missing) return <SkillNotFound back={back} />;
  if (lesson?.skill_status === "locked")
    return <LockedLesson back={back} name={lesson.skill_name} />;
  const blocked = busy || retry === "load";
  return (
    <>
      <LessonHeader back={back}>
        {lesson && <>{lesson.skill_name}</>}
      </LessonHeader>
      {lesson && (
        <p className="mt-2 max-w-3xl text-muted">{lesson.skill_description}</p>
      )}
      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <LessonVideo state={state} player={player}>
          {lesson && (
            <Explain
              key={lesson.video.id}
              skillId={id}
              videoId={lesson.video.youtube_id}
              player={player}
              disabled={blocked}
              draft={explanation}
              onDraft={setExplanation}
            />
          )}
        </LessonVideo>
        {(lesson || practice.task) && (
          <div className="min-w-0 space-y-10 border-t border-line pt-8 lg:border-t-0 lg:pt-0">
            {lesson && (
              <>
                <Tutor
                  key={lesson.video.id}
                  skillId={id}
                  videoId={lesson.video.youtube_id}
                  player={player}
                  disabled={blocked}
                />
                <Quiz
                  done={lesson.skill_status === "done"}
                  key={"quiz-" + lesson.video.id}
                  skillId={id}
                  video={lesson.video}
                  player={player}
                  disabled={blocked}
                  back={back}
                  onPassed={() => void run("load")}
                />
              </>
            )}
            <Practice practice={practice} />
            <Flashcards deck={deck} />
          </div>
        )}
      </div>
    </>
  );
}
