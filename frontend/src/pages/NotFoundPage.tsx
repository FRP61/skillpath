import { Link } from "react-router";
import { buttonStyles } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { NotFound } from "@/components/ui/message";
import { usePageTitle } from "@/lib/usePageTitle";

/** Any address the router does not know. */
export function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <main className="flex grow flex-col items-start px-6 pt-8 pb-12 lg:px-[7vw] lg:py-[min(4rem,7dvh)]">
      <Logo className="lg:text-3xl" />
      <div className="my-auto">
        <NotFound title="Page not found">
          Check the address. The page may have moved.
        </NotFound>
        <Link to="/start" className={buttonStyles({ className: "mt-8" })}>
          Back to start
        </Link>
      </div>
    </main>
  );
}
