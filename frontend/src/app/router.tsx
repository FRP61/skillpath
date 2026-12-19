import { Route, Routes } from "react-router";

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <main className="p-8">
            <h1 className="text-3xl font-bold">SkillPath</h1>
          </main>
        }
      />
    </Routes>
  );
}
