import { useEffect, useState } from "react";
import { useBlocker } from "react-router";
import type { FieldErrors, UseFormReturn } from "react-hook-form";
import type { EditorValues } from "@/features/catalogue/draft-editor/form";
import type { PartsStore } from "@/features/catalogue/draft-editor/rubrics/parts";
import {
  definitionPointer,
  rubricOf,
  RUBRICS,
  topLevelKey,
} from "@/features/catalogue/shared/rubrics";
import type { DefinitionProblem } from "@/features/catalogue/draft-editor/definitionChecks";
import { takeDraft, useDraftKeeper } from "@/shared/drafts";

export function useRestoredDraft(
  form: UseFormReturn<EditorValues>,
  parts: PartsStore,
  key: string,
  dirty: boolean,
): boolean {
  const [restored] = useState(() => takeDraft(key) as EditorValues | undefined);
  useDraftKeeper(key, () => (dirty ? { ...form.getValues(), parts: parts.parts } : undefined));
  const { replace } = parts;
  useEffect(() => {
    if (!restored) return;
    form.reset(restored, { keepDefaultValues: true });
    replace(restored.parts);
  }, [form, replace, restored]);
  return restored !== undefined;
}

export function useLeaveGuard(dirty: boolean) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    globalThis.addEventListener("beforeunload", warn);
    return () => {
      globalThis.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);
  return blocker;
}

const RUBRIC_OF_FIELD: Record<string, string> = {
  labelFr: "identity",
  labelAr: "identity",
  labelEn: "identity",
  description: "identity",
  family: "identity",
  level: "identity",
  sensitivity: "sensitivity",
};

export function rubricOfFirstError(errors: FieldErrors<EditorValues>): string | undefined {
  const field = Object.keys(errors).find((name) => name !== "parts");
  if (field) return RUBRIC_OF_FIELD[field];
  const part = Object.keys(errors.parts ?? {})[0];
  return part ? rubricOf(`/${part}`).id : undefined;
}

export function placeOf(pointer: string): string {
  const key = topLevelKey(pointer);
  const rubric = RUBRICS.find((r) => r.partKeys.includes(key) || r.fieldKeys.includes(key));
  return rubric?.label ?? "Autre information";
}

export function problemCountOf(errors: FieldErrors<EditorValues>): number {
  const { parts, ...fields } = errors;
  return Object.keys(fields).length + Object.keys(parts ?? {}).length;
}

export function firstRubric(asked: string | null): string {
  return RUBRICS.find((r) => r.id === asked)?.id ?? (RUBRICS[0]?.id as string);
}

export function problemsByPointer(problems: DefinitionProblem[]): Record<string, string> {
  const byPointer: Record<string, string> = {};
  for (const { pointer, message } of problems) {
    const at = definitionPointer(pointer);
    byPointer[at] = byPointer[at] ? `${byPointer[at]} ; ${message}` : message;
  }
  return byPointer;
}
