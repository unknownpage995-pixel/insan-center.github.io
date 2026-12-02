"use client";
import { createContext, useContext } from "react";
import type { useWorkspace } from "./use-workspace";
export const WorkspaceContext = createContext<ReturnType<
  typeof useWorkspace
> | null>(null);
export function useWorkspaceContext() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Workspace context missing");
  return value;
}
