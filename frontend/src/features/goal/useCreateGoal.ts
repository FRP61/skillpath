import { useState } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { useRequest } from "@/features/session/useRequest";
import { goalError } from "./errorMessage";

/** Creates a goal with its skill map. */
export function useCreateGoal(onCreated: (goalId: string) => void) {
  const { busy, send } = useRequest();
  const [error, setError] = useState("");

  function create(body: components["schemas"]["GoalCreate"]) {
    setError("");
    void send(
      (signal) => api.POST("/goals", { body, signal }),
      (result) => {
        if (result?.data) onCreated(result.data.goal_id);
        else setError(goalError(result?.response));
      },
    );
  }
  return { create, busy, error, clearError: () => setError("") };
}
