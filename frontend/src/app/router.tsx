import { lazy, Suspense } from "react";
import { LessonPage } from "@/pages/LessonPage";
import { GoalPage } from "@/pages/GoalPage";
import { Home } from "@/pages/Home";
import { PassportPage } from "@/pages/PassportPage";
import { ReviewPage } from "@/pages/ReviewPage";
import { Start } from "@/pages/Start";
import { TodayPage } from "@/pages/TodayPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { ProgressHeader } from "@/features/progress/ProgressHeader";
import { Route, Routes, useLocation, Outlet } from "react-router";

// A production build replaces DEV with false and drops the import with its chunk.
const DevUi = import.meta.env.DEV
  ? lazy(() => import("@/pages/DevUi").then((m) => ({ default: m.DevUi })))
  : null;

export function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <Routes>
      <Route
        element={
          <>
            <ProgressHeader key={pathname} />
            <Outlet />
          </>
        }
      >
        <Route path="/skills/:skillId" element={<LessonPage />} />
        <Route path="/today" element={<TodayPage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/goals/:id" element={<GoalPage />} />
      </Route>
      <Route path="/" element={<Home />} />
      <Route path="/start" element={<Start />} />
      {/* Outside the progress header: a visitor has no progress to load. */}
      <Route path="/p/:token" element={<PassportPage />} />
      {DevUi && (
        <Route
          path="/dev/ui"
          element={
            <Suspense>
              <DevUi />
            </Suspense>
          }
        />
      )}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
