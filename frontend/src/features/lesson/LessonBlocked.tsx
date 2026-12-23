import { LockKeyhole } from "lucide-react";
import { NotFound } from "@/components/ui/message";
import { LessonHeader, type BackLink } from "./LessonHeader";

export function SkillNotFound({ back }: { back: BackLink }) {
  return (
    <>
      <LessonHeader back={back} />
      <NotFound title="Skill not found">
        Check the link. A skill opens only in the browser that created its map.
      </NotFound>
    </>
  );
}

export function LockedLesson({ back, name }: { back: BackLink; name: string }) {
  return (
    <>
      <LessonHeader back={back} />
      <h1 className="mt-8 text-3xl tracking-tight">
        Finish the earlier skills first
      </h1>
      <p className="mt-3 flex items-center gap-3 text-muted">
        <LockKeyhole
          aria-hidden="true"
          size={20}
          strokeWidth={1.75}
          className="shrink-0"
        />
        <span className="min-w-0">{name}</span>
      </p>
    </>
  );
}
