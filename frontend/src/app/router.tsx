import { LessonPage } from "@/pages/LessonPage";
import { GoalPage } from "@/pages/GoalPage";
import { Home } from "@/pages/Home";
import { Start } from "@/pages/Start";
import { DevUi } from "@/pages/DevUi";
import { ProgressHeader } from "@/features/progress/ProgressHeader";
import { Route, Routes, useLocation, Outlet } from "react-router";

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
        <Route path="/goals/:id" element={<GoalPage />} />
      </Route>
      <Route path="/" element={<Home />} />
      <Route path="/start" element={<Start />} />
      <Route path="/dev/ui" element={<DevUi />} />
    </Routes>
  );
}
