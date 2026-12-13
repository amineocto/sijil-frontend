import { useState } from "react";
import { useSearchParams } from "react-router";
import { takeDraft, useDraftKeeper } from "@/shared/drafts";
import { PARTY_OPTIONS } from "@/shared/labels";
import type { PartyType } from "@/shared/types";
import { STEPS, type DepositInput, type StepId } from "@/features/deposit/depositSteps";

const DRAFT = "depot";

function knownParty(value: unknown): value is PartyType {
  return PARTY_OPTIONS.some((o) => o.value === value);
}

function knownStep(value: unknown): value is StepId {
  return STEPS.some((s) => s.id === value);
}

function textOf(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function useDepositInput() {
  const [params] = useSearchParams();
  const [input, setInput] = useState<DepositInput>(() => {
    const draft = (takeDraft(DRAFT) ?? {}) as Partial<Record<keyof DepositInput, unknown>>;
    const asked = params.get("partyType");
    const code = textOf(draft.code) ?? null;
    return {
      step: code && knownStep(draft.step) ? draft.step : "type",
      code,
      values: (draft.values as Record<string, string> | undefined) ?? {},
      partyType: knownParty(draft.partyType)
        ? draft.partyType
        : knownParty(asked)
          ? asked
          : "CUSTOMER",
      partyId: textOf(draft.partyId) ?? params.get("partie") ?? "",
      channel: textOf(draft.channel) ?? "",
      vip: draft.vip === true,
    };
  });
  useDraftKeeper(DRAFT, () => input);
  const change = (patch: Partial<DepositInput>) => {
    setInput((current) => ({ ...current, ...patch }));
  };
  return { input, change };
}
