import { useNavigate } from "react-router";
import { Card } from "@/components/ui/card";
import { GoalForm } from "@/features/goal/GoalForm";

export function Home() {
  const navigate = useNavigate();
  return (
    <main className="mx-auto max-w-xl px-5 py-12 text-ink">
      <p className="font-bold text-brand">SkillPath</p>
      <h1 className="mt-3 mb-8 text-4xl font-bold">
        What do you want to learn?
      </h1>
      <Card>
        <GoalForm
          onCreated={(id) => {
            void navigate(`/goals/${id}`);
          }}
        />
      </Card>
    </main>
  );
}
