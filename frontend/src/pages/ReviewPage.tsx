import { Review } from "@/features/review/Review";
import { usePageTitle } from "@/lib/usePageTitle";

export function ReviewPage() {
  usePageTitle("Review");
  return (
    <main className="mx-auto w-full max-w-6xl grow px-6 pt-8 pb-12">
      <Review />
    </main>
  );
}
