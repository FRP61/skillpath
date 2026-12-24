import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { Brackets } from "@/components/ui/brackets";
import { buttonStyles } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { usePageTitle } from "@/lib/usePageTitle";

export function Home() {
  usePageTitle();
  return (
    <main className="relative flex shrink-0 grow flex-col overflow-hidden px-6 pt-8 lg:px-[7vw] lg:py-[min(4rem,7dvh)]">
      <Logo className="self-start lg:text-4xl" />
      <div className="my-12 w-full max-w-xl lg:my-auto lg:w-[38vw] lg:max-w-2xl">
        <h1 className="text-[clamp(2.25rem,4.2vw,4.5rem)] leading-[1.1] tracking-tight text-balance">
          Learn anything, one skill at a time
        </h1>
        <Link
          to="/start"
          className={buttonStyles({ size: "large", className: "mt-10 w-full" })}
        >
          Continue as guest
          <ArrowRight aria-hidden="true" size={24} strokeWidth={1.75} />
        </Link>
        <p className="mt-6 text-center text-muted">No account needed.</p>
        <p className="mt-2 text-center">
          <Link
            to="/today"
            className="inline-flex min-h-11 items-center px-2 underline decoration-field underline-offset-4 transition-colors hover:decoration-text"
          >
            Continue learning
          </Link>
        </p>
      </div>
      {/* The art touches the right and bottom edges, so it bleeds off the screen.
          The eye frame is in percent of the picture and follows its size. */}
      <div className="relative -mr-6 mt-auto w-[min(100%,36rem)] self-end lg:absolute lg:right-0 lg:bottom-0 lg:mr-0 lg:w-[min(50vw,96dvh)]">
        <img src="/art/falcon-head.webp" alt="" className="block w-full" />
        <Brackets className="top-[22%] right-[38.5%] bottom-[59%] left-[35.5%]" />
      </div>
    </main>
  );
}
