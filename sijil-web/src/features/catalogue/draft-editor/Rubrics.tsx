import { useWatch, type FieldErrors, type UseFormReturn } from "react-hook-form";
import { RUBRICS, type Rubric } from "@/features/catalogue/shared/rubrics";
import {
  PartsProvider,
  unclaimedProblems,
  usePart,
  type PartsStore,
} from "@/features/catalogue/draft-editor/rubrics/parts";
import { LEVELS, SENSITIVITIES, type EditorValues } from "@/features/catalogue/draft-editor/form";
import { MetadataPreview } from "@/features/catalogue/draft-editor/MetadataPreview";
import {
  FilenetEditor,
  PartiesEditor,
  VisibilityEditor,
} from "@/features/catalogue/draft-editor/rubrics/editors";
import { MetadataEditor } from "@/features/catalogue/draft-editor/rubrics/metadata";
import { FAMILY_LABELS } from "@/shared/documentTypes";
import { PARTY_TYPE_LABELS, SENSITIVITY_LABELS } from "@/shared/labels";
import { Notice, SelectField, TabErrorCount, Tabs, TextAreaField, TextField } from "@/shared/ui";
import { CodeIcon, RUBRIC_ICONS } from "@/shared/ui/icons";
import { ProcessingEditor } from "@/features/catalogue/draft-editor/rubrics/ProcessingEditor";
import { StorageEditor } from "@/features/catalogue/draft-editor/rubrics/StorageEditor";
import {
  RetentionEditor,
  ValidityEditor,
} from "@/features/catalogue/draft-editor/rubrics/lifecycleEditors";

export function Rubrics({
  form,
  parts,
  readOnly,
  selected,
  onSelect,
  pending,
}: {
  form: UseFormReturn<EditorValues>;
  parts: PartsStore;
  readOnly: boolean;
  selected?: string;
  onSelect?: (id: string) => void;
  pending?: ReadonlySet<string> | undefined;
}) {
  const errors = form.formState.errors;
  return (
    <PartsProvider store={parts}>
      <Tabs
        label="Rubriques de la définition"
        keepMounted
        {...(selected ? { selected } : {})}
        {...(onSelect ? { onSelect } : {})}
        tabs={RUBRICS.map((rubric) => {
          const count = errorCount(rubric, errors);
          const partErrors = unclaimedProblems(parts, rubric.partKeys);
          return {
            id: rubric.id,
            ...(pending?.has(rubric.id) ? { description: "À compléter avant la soumission" } : {}),
            label: (
              <>
                <CodeIcon icons={RUBRIC_ICONS} code={rubric.id} className="size-4 shrink-0" />
                {rubric.label}
                {pending?.has(rubric.id) && count === 0 && (
                  <span className="size-2 rounded-full bg-yellow-500" aria-hidden="true" />
                )}
                {count > 0 && <TabErrorCount count={count} />}
              </>
            ),
            content: (
              <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
                {rubric.id === "identity" && <IdentityFields form={form} />}
                {rubric.id === "sensitivity" && (
                  <SelectField
                    label="Sensibilité"
                    required
                    description="Un document sensible ou restreint n'est visible que des profils habilités."
                    options={[
                      { value: "", label: "Non renseignée" },
                      ...SENSITIVITIES.map((v) => ({
                        value: v,
                        label: SENSITIVITY_LABELS[v] ?? v,
                      })),
                    ]}
                    error={errors.sensitivity?.message}
                    {...form.register("sensitivity")}
                  />
                )}
                {partErrors.length > 0 && (
                  <Notice tone="danger" title="À corriger dans cette rubrique">
                    <ul className="list-disc ps-5">
                      {partErrors.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </Notice>
                )}
                <StructuredRubric id={rubric.id} />
                {rubric.id === "metadata" && <MetadataPreviewOf />}
              </fieldset>
            ),
          };
        })}
      />
    </PartsProvider>
  );
}

function StructuredRubric({ id }: { id: string }) {
  switch (id) {
    case "identity":
      return <PartiesEditor />;
    case "metadata":
      return <MetadataEditor />;
    case "validity":
      return <ValidityEditor />;
    case "retention":
      return <RetentionEditor />;
    case "storage":
      return <StorageEditor />;
    case "processing":
      return <ProcessingEditor />;
    case "sensitivity":
      return <VisibilityEditor />;
    case "filenet":
      return <FilenetEditor />;
    default:
      return null;
  }
}

function IdentityFields({ form }: { form: UseFormReturn<EditorValues> }) {
  const errors = form.formState.errors;
  const family = useWatch({ control: form.control, name: "family" });
  const families = Object.entries(FAMILY_LABELS).map(([value, label]) => ({ value, label }));
  if (family && !FAMILY_LABELS[family]) families.push({ value: family, label: family });
  return (
    <>
      <TextField
        label="Libellé français"
        required
        error={errors.labelFr?.message}
        {...form.register("labelFr")}
      />
      <TextAreaField
        label="Description"
        description="Ce que contient la pièce et à quoi elle sert, pour les contributeurs et les agents qui la déposent."
        rows={3}
        error={errors.description?.message}
        {...form.register("description")}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Libellé arabe"
          dir="rtl"
          lang="ar"
          error={errors.labelAr?.message}
          {...form.register("labelAr")}
        />
        <TextField label="Libellé anglais" lang="en" {...form.register("labelEn")} />
        <SelectField
          label="Famille"
          required
          options={[{ value: "", label: "Non renseignée" }, ...families]}
          error={errors.family?.message}
          {...form.register("family")}
        />
        <SelectField
          label="Niveau de rattachement"
          required
          description="La partie à laquelle chaque document est rattaché."
          options={[
            { value: "", label: "Non renseigné" },
            ...LEVELS.map((v) => ({ value: v, label: PARTY_TYPE_LABELS[v] ?? v })),
          ]}
          error={errors.level?.message}
          {...form.register("level")}
        />
      </div>
    </>
  );
}

function MetadataPreviewOf() {
  const schema = usePart<unknown>("metadataSchema");
  return <MetadataPreview schema={schema.value} />;
}

function errorCount(rubric: Rubric, errors: FieldErrors<EditorValues>): number {
  const identity: Record<string, (keyof EditorValues)[]> = {
    identity: ["labelFr", "labelAr", "labelEn", "description", "family", "level"],
    sensitivity: ["sensitivity"],
  };
  const fields = (identity[rubric.id] ?? []).filter((f) => errors[f]).length;
  return fields + rubric.partKeys.filter((key) => errors.parts?.[key]).length;
}
