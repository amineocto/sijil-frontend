import type { MetadataField } from "@/shared/metadata";
import type { PartyType, PublishedType } from "@/shared/types";
import {
  at,
  fileProblem,
  idProblem,
  metadataProblems,
  PARTY_ID,
  PARTY_ID_HINT,
  type Problems,
} from "@/shared/validation";

export const STEPS = [
  { id: "type", title: "Type de document" },
  { id: "fichier", title: "Fichier" },
  { id: "informations", title: "Informations" },
  { id: "relecture", title: "Relecture et confirmation" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

export interface DepositInput {
  step: StepId;
  code: string | null;
  values: Record<string, string>;
  partyType: PartyType;
  partyId: string;
  channel: string;
  vip: boolean;
}

const FILE_FIELDS = ["file", "channel"];
export const HOLDER_FIELD = "parties/0/id";

export function stepOfField(field: string, metadataFields: string[]): StepId {
  if (field === "documentType") return "type";
  if (FILE_FIELDS.includes(field)) return "fichier";
  if (field === HOLDER_FIELD || metadataFields.includes(field)) return "informations";
  return "relecture";
}

export function stepIndex(step: StepId): number {
  return STEPS.findIndex((s) => s.id === step);
}

export function firstStepWithProblems(
  fields: string[],
  metadataFields: string[],
): StepId | undefined {
  const steps = fields.map((field) => stepOfField(field, metadataFields));
  return STEPS.find((s) => steps.includes(s.id))?.id;
}

export function problemsOfStep<T>(
  problems: Record<string, T>,
  step: StepId,
  metadataFields: string[],
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(problems).filter(([field]) => stepOfField(field, metadataFields) === step),
  );
}

export function localProblems(
  type: PublishedType | undefined,
  fields: MetadataField[],
  input: DepositInput,
  file: File | null,
): Problems {
  return {
    ...at("documentType", input.code ? undefined : "Choisissez un type de document"),
    ...(type
      ? at(
          "file",
          fileProblem(file, type.definition.formats ?? [], type.definition.maxSizeMb ?? 50),
        )
      : {}),
    ...metadataProblems(fields, input.values),
    ...at(HOLDER_FIELD, idProblem(input.partyId, PARTY_ID, { hint: PARTY_ID_HINT })),
  };
}
