import { useNavigate } from "react-router";
import { Brackets } from "@/components/ui/brackets";
import { Logo } from "@/components/ui/logo";
import { GoalForm } from "@/features/goal/GoalForm";
import { usePageTitle } from "@/lib/usePageTitle";

export function Start() {
  usePageTitle("Set a goal");
  const navigate = useNavigate();
  return (
    <main className="relative flex shrink-0 grow flex-col overflow-hidden px-6 py-8 lg:px-[7vw] lg:py-[min(4rem,7dvh)]">
      <Logo className="self-start lg:text-3xl" />
      <div className="relative z-10 my-12 w-full max-w-xl lg:my-auto lg:w-[38vw] lg:max-w-2xl lg:py-8">
        <h1 className="mb-10 text-[clamp(2.25rem,4.2vw,4.5rem)] leading-[1.1] tracking-tight text-balance">
          What goal are you working toward?
        </h1>
        <GoalForm
          onCreated={(id) => {
            void navigate(`/goals/${id}`);
          }}
        />
      </div>
      <div className="relative mx-auto mt-4 mb-6 w-[min(92%,32rem)] lg:absolute lg:top-1/2 lg:right-[6vw] lg:m-0 lg:w-[min(50vw,86dvh)] lg:-translate-y-1/2">
        <img src="/art/falcon-flying.webp" alt="" className="block w-full" />
        <Brackets className="top-[20%] -right-[4%] -bottom-[3%] left-[14.5%]">
          <span className="absolute bottom-full left-0 mb-3 font-mono text-sm whitespace-pre text-accent sm:text-lg">
            falcon 0.98
          </span>
        </Brackets>
      </div>
    </main>
  );
}
