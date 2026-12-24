import { Today } from "@/features/today/Today";
import { usePageTitle } from "@/lib/usePageTitle";

export function TodayPage() {
  usePageTitle("Today");
  return (
    <main className="mx-auto w-full max-w-6xl grow px-6 pt-8 pb-12">
      <Today />
    </main>
  );
}
