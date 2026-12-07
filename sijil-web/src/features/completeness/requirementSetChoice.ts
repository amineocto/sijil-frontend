import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";

const LAST_CHOICE = "sijil.completeness.requirementSet";

function remembered(): string | null {
  try {
    return localStorage.getItem(LAST_CHOICE);
  } catch {
    return null;
  }
}

function remember(code: string) {
  try {
    localStorage.setItem(LAST_CHOICE, code);
  } catch {
    return;
  }
}

export function useRequirementSetChoice() {
  const [chosen, setChosen] = useState<string | null>(remembered);
  const sets = useQuery({
    queryKey: ["requirement-sets"],
    queryFn: () => call(api.GET("/api/requirement-sets", {})),
  });
  const published = (sets.data ?? [])
    .filter((s) => s.status !== "DRAFT" || s.version > 1)
    .sort((a, b) => a.definition.label.localeCompare(b.definition.label, "fr"));
  const code = published.some((s) => s.code === chosen) ? chosen : (published[0]?.code ?? null);
  return {
    pending: sets.isPending,
    published,
    code,
    choose: (next: string) => {
      setChosen(next);
      remember(next);
    },
  };
}
