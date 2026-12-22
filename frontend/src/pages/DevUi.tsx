import { useState } from "react";
import { Check, Flame, RotateCcw, ScanEye, Sparkles, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/ui/logo";
import { Radio } from "@/components/ui/radio";
import { Progress } from "@/components/ui/progress";

export function DevUi() {
  const [xp, setXp] = useState(60);
  const done = xp === 100;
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
            </Card>
          </section>
          <section>
            <h2>Fields</h2>
            <Card className="grid min-h-40 gap-4">
              <Input aria-label="Goal" placeholder="Learn photography" />
              <div className="flex flex-wrap gap-x-8 gap-y-2">
                {["Beginner", "Some experience"].map((label, i) => (
                  <label key={label} className="flex items-center gap-3">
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
        </div>
      </div>
    </main>
  );
}
