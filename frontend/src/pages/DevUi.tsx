import { useState } from "react";
import { Check, Flame, RotateCcw, ScanEye, Sparkles, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Brackets } from "@/components/ui/brackets";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Logo } from "@/components/ui/logo";
import { Radio } from "@/components/ui/radio";
import { Progress } from "@/components/ui/progress";
import { AnswerForm } from "@/features/lesson/AnswerForm";
import { TimeChip } from "@/features/lesson/TimeChip";
import { QuestionForm } from "@/features/level-test/QuestionForm";
import { timestamp } from "@/features/lesson/useVideoJump";
import { PracticeReview } from "@/features/practice/PracticeReview";
import { Flashcard } from "@/features/review/Flashcard";
import { SkillButton } from "@/features/roadmap/SkillButton";
import type { RoadmapSkill } from "@/lib/roadmap-layout";
import { usePageTitle } from "@/lib/usePageTitle";

const skills: RoadmapSkill[] = (
  [
    ["Vectors", "done"],
    ["Image filters", "open"],
    ["Edge detection", "locked"],
  ] as const
).map(([name, status]) => ({
  id: name,
  name,
  status,
  description: "",
  requires: [],
  practice_done: name === "Vectors",
}));
const review = {
  passed: false,
  criteria: [
    { criterion: "Uses two vectors", met: true, comment: "Both are there." },
    { criterion: "Names the angle", met: false, comment: "No angle yet." },
  ],
  summary: "A good start: both songs became vectors.",
  next_step: "Add the angle between them.",
  xp_earned: 0,
};

export function DevUi() {
  const [xp, setXp] = useState(60);
  const [skillId, setSkillId] = useState("Image filters");
  const [jumped, setJumped] = useState<number>();
  const [choice, setChoice] = useState<number>();
  const [answer, setAnswer] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(false);
  const done = xp === 100;
  usePageTitle("Components");
  return (
    <main className="min-h-screen px-5 py-12 sm:py-20">
      <div className="mx-auto max-w-5xl">
        <header className="mb-12">
          <Logo />
          <h1 className="mt-4 text-4xl tracking-tight sm:text-6xl">
            Component playground
          </h1>
          <p className="mt-4 text-lg">
            Complete a lesson to see how progress and rewards change.
          </p>
        </header>
        <div className="grid gap-x-10 gap-y-10 md:grid-cols-2 [&_h2]:mb-4 [&_h2]:text-2xl [&_h2]:font-medium">
          <section>
            <h2>Buttons</h2>
            <Card className="flex min-h-40 flex-wrap items-center gap-4">
              <Button
                className="grow"
                disabled={done}
                onClick={() => setXp(xp + 20)}
              >
                <Check aria-hidden="true" />
                {done ? "Goal reached" : "Complete lesson"}
              </Button>
              <Button variant="secondary" onClick={() => setXp(60)}>
                <RotateCcw aria-hidden="true" size={18} />
                Reset
              </Button>
              <Button variant="quiet">Skip the test</Button>
            </Card>
          </section>
          <section>
            <h2>Fields</h2>
            <Card className="grid min-h-40 gap-4">
              <Input aria-label="Goal" placeholder="Learn photography" />
              <Textarea
                aria-label="Job posting"
                placeholder="Paste the text of a job or internship"
              />
              <div className="flex flex-wrap gap-x-8 gap-y-2">
                {["Beginner", "Some experience"].map((label, i) => (
                  <label
                    key={label}
                    className="flex min-h-11 items-center gap-3"
                  >
                    <Radio name="experience" defaultChecked={i === 0} />
                    {label}
                  </label>
                ))}
              </div>
            </Card>
          </section>
          <section>
            <h2>Cards</h2>
            <Card className="flex min-h-40 items-center gap-5">
              <div className="grid size-16 shrink-0 place-items-center rounded-action bg-accent text-on-accent sm:size-20">
                <ScanEye aria-hidden="true" size={44} />
              </div>
              <div>
                <p className="text-muted">Computer vision</p>
                <h3 className="text-2xl font-medium">Edge detection</h3>
                <p className="mt-1">5 min &middot; +20 XP</p>
              </div>
            </Card>
          </section>
          <section>
            <h2>Progress</h2>
            <Card className="flex min-h-36 flex-col justify-center gap-4">
              <div className="flex justify-between text-lg">
                <span>Daily goal</span>
                <span>{xp} / 100 XP</span>
              </div>
              <Progress aria-label="Daily goal" value={xp} />
            </Card>
          </section>
          <section>
            <h2>Badges</h2>
            <Card
              className="flex min-h-36 flex-wrap items-center gap-3"
              aria-live="polite"
            >
              <Badge variant="xp">
                <Zap size={18} fill="currentColor" aria-hidden="true" />
                {xp} XP
              </Badge>
              <Badge variant="streak">
                <Flame size={18} aria-hidden="true" />
                7-day streak
              </Badge>
              <Badge>
                <Sparkles size={18} aria-hidden="true" />
                {done ? "Goal reached" : "Level 3"}
              </Badge>
            </Card>
          </section>
          <section>
            <h2>Timecode chip</h2>
            <Card className="flex min-h-36 flex-wrap items-center gap-4">
              <TimeChip seconds={88} onJump={setJumped} />
              <TimeChip seconds={5313} onJump={setJumped} />
              <p className="text-muted" aria-live="polite">
                {jumped === undefined
                  ? "Pick a moment of the video"
                  : "The video plays from " + timestamp(jumped)}
              </p>
            </Card>
          </section>
          <section>
            <h2>Map nodes</h2>
            {/* On the page color, as on the map. */}
            <div className="grid min-h-36 grid-cols-3 gap-2">
              {skills.map((skill) => (
                <SkillButton
                  key={skill.id}
                  skill={skill}
                  selected={skill.id === skillId}
                  onSelect={setSkillId}
                  className="flex-col gap-4 pt-3.5 text-center"
                />
              ))}
            </div>
          </section>
          <section>
            <h2>Brackets</h2>
            <div className="relative grid min-h-36 place-items-center text-muted">
              Marks what matters on a picture
              <Brackets className="inset-0" />
            </div>
          </section>
          <section>
            <h2>States</h2>
            <Card className="flex min-h-36 flex-col justify-center gap-4">
              <Loading>Loading lesson…</Loading>
              <ErrorMessage>Check your connection and try again.</ErrorMessage>
            </Card>
          </section>
          <section>
            <h2>Level test question</h2>
            <QuestionForm
              question={{
                prompt: "What does the dot product of two unit vectors show?",
                options: [
                  "The angle between them",
                  "Their combined length",
                  "The area between them",
                ],
              }}
              number={3}
              total={8}
              choice={choice}
              onChoose={setChoice}
              onNext={() => setChoice(undefined)}
            >
              <Button variant="secondary">Back</Button>
            </QuestionForm>
          </section>
          <section>
            <h2>Flashcard</h2>
            <Flashcard
              card={{
                skill_name: "Vectors",
                front: "What does a dot product of zero mean?",
                back: "The two vectors are perpendicular.",
              }}
              position="Card 1 of 8"
              shown={shown}
              onShow={() => setShown(true)}
              onAnswer={() => setShown(false)}
            />
          </section>
          <section className="space-y-6">
            <h2>Answer and review</h2>
            <AnswerForm
              label="Your answer"
              min={20}
              max={4000}
              value={answer}
              onValue={setAnswer}
              onSubmit={() => setAttempt(attempt + 1)}
              submitLabel="Submit for review"
              busy={false}
              busyText="Reviewing your answer…"
            />
            <PracticeReview
              review={attempt ? review : undefined}
              attempt={attempt}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
