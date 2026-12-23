import { useParams } from "react-router";
import { Lesson } from "@/features/lesson/Lesson";
import { SkillNotFound } from "@/features/lesson/LessonBlocked";
import { backLink } from "@/features/lesson/LessonHeader";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function LessonPage() {
  const { skillId = "" } = useParams();
  return (
    <main className="mx-auto w-full max-w-6xl grow px-6 pt-8 pb-12 wrap-anywhere">
      {uuid.test(skillId) ? (
        <Lesson key={skillId} id={skillId} />
      ) : (
        <SkillNotFound back={backLink()} />
      )}
    </main>
  );
}
