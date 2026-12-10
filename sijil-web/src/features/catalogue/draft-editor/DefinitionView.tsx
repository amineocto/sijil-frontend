import { useForm } from "react-hook-form";
import { toValues, type EditorValues } from "@/features/catalogue/draft-editor/form";
import { Rubrics } from "@/features/catalogue/draft-editor/Rubrics";
import { usePartsStore } from "@/features/catalogue/draft-editor/rubrics/parts";

export function DefinitionView({ definition }: { definition: Record<string, unknown> }) {
  const values = toValues(definition);
  const form = useForm<EditorValues>({ defaultValues: values });
  const parts = usePartsStore(values.parts);
  return (
    <div role="group" aria-label="Définition du type, en lecture seule">
      <Rubrics form={form} parts={parts} readOnly />
    </div>
  );
}
