import { useState } from "react";
import { isEvaluable, useRequirementSets } from "@/shared/requirementSets";
import { unlessStorageIsUnavailable } from "@/shared/storage";

const LAST_CHOICE = "sijil.completeness.requirementSet";

function remembered(): string | null {
  try {
    return localStorage.getItem(LAST_CHOICE);
  } catch {
    return null;
  }
}

export function useRequirementSetChoice() {
  const [chosen, setChosen] = useState<string | null>(remembered);
  const sets = useRequirementSets();
  const published = (sets.data ?? [])
    .filter(isEvaluable)
    .sort((a, b) => a.definition.label.localeCompare(b.definition.label, "fr"));
  const code = published.some((s) => s.code === chosen) ? chosen : (published[0]?.code ?? null);
  return {
    pending: sets.isPending,
    error: sets.error,
    retry: () => void sets.refetch(),
    published,
    code,
    choose: (next: string) => {
      setChosen(next);
      unlessStorageIsUnavailable(() => {
        localStorage.setItem(LAST_CHOICE, next);
      });
    },
  };
}
