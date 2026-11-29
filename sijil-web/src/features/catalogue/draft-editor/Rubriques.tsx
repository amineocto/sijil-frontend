import { useWatch, type FieldErrors, type UseFormReturn } from "react-hook-form";
import { RUBRIQUES, type Rubrique } from "@/features/catalogue/shared/rubriques";
import { LEVELS, SENSITIVITIES, type EditorValues } from "@/features/catalogue/draft-editor/form";
import { MetadataPreview } from "@/features/catalogue/draft-editor/MetadataPreview";
import {
  FilenetEditor,
  PartiesEditor,
  VisibilityEditor,
} from "@/features/catalogue/draft-editor/rubrics/editors";
import { MetadataEditor } from "@/features/catalogue/draft-editor/rubrics/metadata";
import { FAMILY_LABELS } from "@/features/dossier/dossier";
import { PARTY_TYPE_LABELS, SENSITIVITY_LABELS } from "@/shared/labels";
import { Notice, SelectField, Tabs, TextAreaField, TextField } from "@/shared/ui";
import { CodeIcon, RUBRIC_ICONS } from "@/shared/ui/icons";
import { ProcessingEditor } from "@/features/catalogue/draft-editor/rubrics/ProcessingEditor";
import { StorageEditor } from "@/features/catalogue/draft-editor/rubrics/StorageEditor";
import {
  RetentionEditor,
  ValidityEditor,
} from "@/features/catalogue/draft-editor/rubrics/lifecycleEditors";

export function Rubriques({
  form,
  readOnly,
}: {
  form: UseFormReturn<EditorValues>;
  readOnly: boolean;
}) {
  const errors = form.formState.errors;
  return (
    <Tabs
      label="Rubriques de la définition"
      keepMounted
      tabs={RUBRIQUES.map((rubrique) => {
        const count = errorCount(rubrique, errors);
        const jsonErrors = rubrique.jsonKeys
          .map((key) => errors.json?.[key]?.message)
          .filter((m): m is string => Boolean(m));
        return {
          id: rubrique.id,
          label: (
            <>
              <CodeIcon icons={RUBRIC_ICONS} code={rubrique.id} className="size-4 shrink-0" />
              {rubrique.label}
              {count > 0 && (
                <span
                  className="rounded-full bg-red-100 px-2 text-xs text-red-700"
                  aria-label={`${String(count)} erreur(s)`}
                >
                  {count}
                </span>
              )}
            </>
          ),
          content: (
            <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
              {rubrique.id === "identite" && <IdentityFields form={form} />}
              {rubrique.id === "sensibilite" && (
                <SelectField
                  label="Sensibilité"
                  description="Un document sensible ou restreint n'est visible que des profils habilités."
                  options={[
                    { value: "", label: "Non renseignée" },
                    ...SENSITIVITIES.map((v) => ({ value: v, label: SENSITIVITY_LABELS[v] ?? v })),
                  ]}
                  error={errors.sensitivity?.message}
                  {...form.register("sensitivity")}
                />
              )}
              {jsonErrors.length > 0 && (
                <Notice tone="danger" title="À corriger dans cette rubrique">
                  <ul className="list-disc ps-5">
                    {jsonErrors.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </Notice>
              )}
              <StructuredRubric id={rubrique.id} form={form} />
              {rubrique.id === "metadonnees" && <MetadataPreviewOf form={form} />}
            </fieldset>
          ),
        };
      })}
    />
  );
}

function StructuredRubric({ id, form }: { id: string; form: UseFormReturn<EditorValues> }) {
  switch (id) {
    case "identite":
      return <PartiesEditor form={form} />;
    case "metadonnees":
      return <MetadataEditor form={form} />;
    case "validite":
      return <ValidityEditor form={form} />;
    case "retention":
      return <RetentionEditor form={form} />;
    case "stockage":
      return <StorageEditor form={form} />;
    case "traitements":
      return <ProcessingEditor form={form} />;
    case "sensibilite":
      return <VisibilityEditor form={form} />;
    case "filenet":
      return <FilenetEditor form={form} />;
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
          options={[{ value: "", label: "Non renseignée" }, ...families]}
          error={errors.family?.message}
          {...form.register("family")}
        />
        <SelectField
          label="Niveau de rattachement"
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

function MetadataPreviewOf({ form }: { form: UseFormReturn<EditorValues> }) {
  const text = useWatch({ control: form.control, name: "json.metadataSchema" });
  return <MetadataPreview schemaText={text} />;
}

function errorCount(rubrique: Rubrique, errors: FieldErrors<EditorValues>): number {
  const identity: Record<string, (keyof EditorValues)[]> = {
    identite: ["labelFr", "labelAr", "labelEn", "description", "family", "level"],
    sensibilite: ["sensitivity"],
  };
  const fields = (identity[rubrique.id] ?? []).filter((f) => errors[f]).length;
  const json = rubrique.jsonKeys.filter((key) => errors.json?.[key]).length;
  return fields + json;
}
