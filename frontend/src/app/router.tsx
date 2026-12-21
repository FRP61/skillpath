import { LessonPage } from "@/pages/LessonPage";
import { GoalPage } from "@/pages/GoalPage";
import { Home } from "@/pages/Home";
import { DevUi } from "@/pages/DevUi";
import { Route, Routes } from "react-router";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/skills/:skillId" element={<LessonPage />} />
      <Route path="/goals/:id" element={<GoalPage />} />
      <Route path="/dev/ui" element={<DevUi />} />
      <Route path="/" element={<Home />} />
    </Routes>
  );
}
