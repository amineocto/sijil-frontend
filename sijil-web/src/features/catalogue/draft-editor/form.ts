import type { FieldErrors, Resolver } from "react-hook-form";
import type { Definition } from "@/shared/api";
import { definitionPointer, PART_KEYS, topLevelKey } from "@/features/catalogue/shared/rubrics";
import { idProblem, SHORT_CODE, SHORT_CODE_HINT, textProblem } from "@/shared/validation";

export const LEVELS = ["CUSTOMER", "PERSON", "ACCOUNT"] as const;
export const SENSITIVITIES = ["STANDARD", "SENSITIVE", "RESTRICTED"] as const;

export interface EditorValues {
  labelFr: string;
  labelAr: string;
  labelEn: string;
  description: string;
  family: string;
  level: (typeof LEVELS)[number] | "";
  sensitivity: (typeof SENSITIVITIES)[number] | "";
  parts: Record<string, unknown>;
}

const LABEL = { max: 120 };

export function editorProblems(values: EditorValues): Partial<Record<keyof EditorValues, string>> {
  const problems = {
    labelFr:
      values.labelFr.trim() === ""
        ? "Le libellé français est obligatoire"
        : textProblem(values.labelFr, LABEL),
    labelAr: textProblem(values.labelAr, LABEL),
    labelEn: textProblem(values.labelEn, LABEL),
    description: textProblem(values.description, { max: 2000 }),
    family: idProblem(values.family, SHORT_CODE, { required: false, hint: SHORT_CODE_HINT }),
  };
  return Object.fromEntries(Object.entries(problems).filter(([, problem]) => problem));
}

export const editorResolver: Resolver<EditorValues> = (values) => {
  const problems = editorProblems(values);
  const errors = Object.fromEntries(
    Object.entries(problems).map(([name, message]) => [name, { type: "validate", message }]),
  ) as FieldErrors<EditorValues>;
  return Object.keys(problems).length > 0 ? { values: {}, errors } : { values, errors: {} };
};

export function toValues(definition: Definition): EditorValues {
  const labels = (definition["labels"] ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    labelFr: text(labels["fr"]),
    labelAr: text(labels["ar"]),
    labelEn: text(labels["en"]),
    description: text(definition["description"]),
    family: text(definition["family"]),
    level: oneOf(LEVELS, definition["level"]),
    sensitivity: oneOf(SENSITIVITIES, definition["sensitivity"]),
    parts: Object.fromEntries(
      PART_KEYS.filter((key) => definition[key] !== undefined).map((key) => [key, definition[key]]),
    ),
  };
}

export function toDefinition(values: EditorValues): Definition {
  const labels: Record<string, string> = { fr: values.labelFr.trim() };
  if (values.labelAr.trim()) labels["ar"] = values.labelAr.trim();
  if (values.labelEn.trim()) labels["en"] = values.labelEn.trim();
  const definition: Definition = { labels };
  if (values.description.trim()) definition["description"] = values.description.trim();
  if (values.family) definition["family"] = values.family;
  if (values.level) definition["level"] = values.level;
  if (values.sensitivity) definition["sensitivity"] = values.sensitivity;
  for (const [key, part] of Object.entries(values.parts)) {
    if (part !== undefined) definition[key] = part;
  }
  return definition;
}

const FIELD_OF_POINTER: Record<string, keyof EditorValues> = {
  "/labels/fr": "labelFr",
  "/labels/ar": "labelAr",
  "/labels/en": "labelEn",
  "/labels": "labelFr",
  "/description": "description",
  "/family": "family",
  "/level": "level",
  "/sensitivity": "sensitivity",
};

export function fieldOfPointer(pointer: string): string | undefined {
  const field = FIELD_OF_POINTER[definitionPointer(pointer)];
  if (field) return field;
  const key = topLevelKey(pointer);
  return PART_KEYS.includes(key) ? `parts.${key}` : undefined;
}

function oneOf<T extends string>(allowed: readonly T[], value: unknown): T | "" {
  return allowed.includes(value as T) ? (value as T) : "";
}
