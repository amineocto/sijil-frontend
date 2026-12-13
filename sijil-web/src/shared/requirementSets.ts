import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";

export const REQUIREMENT_SETS_KEY = ["requirement-sets"] as const;

export function useRequirementSets() {
  return useQuery({
    queryKey: REQUIREMENT_SETS_KEY,
    queryFn: ({ signal }) => call(api.GET("/api/requirement-sets", { signal })),
    select: ({ items }) => items,
  });
}

export function isEvaluable(set: { status: string; version: number }): boolean {
  return set.status !== "DRAFT" || set.version > 1;
}
