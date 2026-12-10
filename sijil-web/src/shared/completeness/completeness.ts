import type { TagVariant } from "@/shared/ui";
import { api, call, type Schemas } from "@/shared/api";
import { PARTY_ROLE_LABELS } from "@/shared/labels";

export type CompletenessRequest = Schemas["CompletenessRequest"];
export type CompletenessResult = Schemas["CompletenessResult"];
export type CompletenessParty = Schemas["CompletenessParty"];
export type CompletenessState = Schemas["CompletenessState"];

export const STATE_LABELS: Record<CompletenessState, string> = {
  SATISFIED: "Satisfaite",
  MISSING: "Manquante",
  EXPIRED: "Expirée",
  INSUFFICIENT: "Insuffisante",
  NOT_APPLICABLE: "Sans objet",
};

export const STATE_COLORS: Record<CompletenessState, TagVariant> = {
  SATISFIED: "success",
  MISSING: "danger",
  EXPIRED: "warning",
  INSUFFICIENT: "warning",
  NOT_APPLICABLE: "default",
};

export const ROLE_LABELS: Record<CompletenessParty["role"], string> = PARTY_ROLE_LABELS;

export function evaluate(request: CompletenessRequest): Promise<CompletenessResult> {
  return call(api.POST("/api/completeness-evaluations", { body: request }));
}

export interface Criterion {
  name: string;
  value: string;
}

const CRITERION_NAME = /^[a-zA-Z][a-zA-Z0-9]{0,31}$/;

export function criterionProblem({ name, value }: Criterion): string | undefined {
  if (!name.trim() && !value.trim()) return undefined;
  if (!CRITERION_NAME.test(name.trim()))
    return "Nom de critère : une lettre puis des lettres ou chiffres, 32 au plus";
  return value.trim() ? undefined : "Indiquez la valeur du critère";
}

export function toContext(criteria: Criterion[]): Record<string, string> {
  return Object.fromEntries(
    criteria
      .filter((c) => c.name.trim() && c.value.trim())
      .map((c) => [c.name.trim(), c.value.trim()]),
  );
}

export function partyLabel(party: CompletenessParty | null | undefined): string {
  if (!party) return "—";
  return `${ROLE_LABELS[party.role]} · ${party.externalId}`;
}
