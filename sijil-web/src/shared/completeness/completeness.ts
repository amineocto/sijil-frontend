import type { TagVariant } from "@/shared/ui";
import { api, call, type Schemas } from "@/shared/api";
import { formatDate, PARTY_ROLE_LABELS } from "@/shared/labels";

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
  return `${ROLE_LABELS[party.role]} · ${party.id}`;
}

export type ExclusionReason = Schemas["ExclusionReason"];
export type CompletenessExclusion = Schemas["CompletenessExclusion"];
export type CompletenessRequirement = CompletenessResult["requirements"][number];

export const EXCLUSION_LABELS: Record<ExclusionReason, string> = {
  NOT_COLLECTED: "doit être fournie pour ce dossier",
  REJECTED: "refusée",
  EXPIRED: "expirée",
  TOO_OLD: "trop ancienne pour cette exigence",
  TYPE_TO_VERIFY: "type à vérifier",
  INSUFFICIENT_ASSURANCE: "niveau de vérification insuffisant",
};

export function exclusionLabel(exclusion: CompletenessExclusion): string {
  const expiresAt = exclusion.candidate.expiresAt;
  return exclusion.reason === "EXPIRED" && expiresAt
    ? `expirée le ${formatDate(expiresAt)}`
    : EXCLUSION_LABELS[exclusion.reason];
}

export function requirementMet(requirement: CompletenessRequirement): boolean {
  return requirement.parties.every((p) => p.state === "SATISFIED" || p.state === "NOT_APPLICABLE");
}

export function folderProgress(result: CompletenessResult): {
  satisfied: number;
  total: number;
  complete: boolean;
  checked: CompletenessRequirement[];
  perFolder: CompletenessRequirement[];
} {
  const applicable = result.requirements.filter((r) =>
    r.parties.some((p) => p.state !== "NOT_APPLICABLE"),
  );
  const checked = applicable.filter((r) => r.reusable);
  const satisfied = checked.filter(requirementMet).length;
  return {
    satisfied,
    total: checked.length,
    complete: checked.length > 0 && satisfied === checked.length,
    checked,
    perFolder: applicable.filter((r) => !r.reusable),
  };
}
