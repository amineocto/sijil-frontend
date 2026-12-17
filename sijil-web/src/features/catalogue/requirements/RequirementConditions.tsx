import { useId, useState } from "react";
import { ChipsField } from "@/shared/ui/ChipsField";
import { Button, TextField } from "@/shared/ui";
import { AddIcon, CloseIcon } from "@/shared/ui/icons";
import { IconButton } from "@/shared/ui/IconButton";
import type { Definition, Scalar } from "@/features/catalogue/requirements/requirementSet";
import { useRequirementSets } from "@/shared/requirementSets";

export function Conditions({
  when,
  readOnly,
  onChange,
}: {
  when: Record<string, Scalar | Scalar[]>;
  readOnly: boolean;
  onChange: (next: Record<string, Scalar | Scalar[]>) => void;
}) {
  const [field, setField] = useState("");
  const suggestionsId = useId();
  const known = useContextFields();
  const entries = Object.entries(when);
  const valuesOf = (v: Scalar | Scalar[]) => (Array.isArray(v) ? v : [v]);
  const update = (key: string, texts: string[]) => {
    const original = valuesOf(when[key] ?? []);
    const typed = texts.map((t) => original.find((o) => String(o) === t) ?? t);
    const others = Object.entries(when).filter(([k]) => k !== key);
    const value = typed.length === 1 ? (typed[0] as Scalar) : typed;
    onChange(Object.fromEntries(typed.length === 0 ? others : [...others, [key, value]]));
  };
  return (
    <div className="flex flex-col gap-3">
      <h5 className="text-sm font-semibold text-gray-900">Conditions d&apos;application</h5>
      {entries.length === 0 && (
        <p className="text-sm text-gray-600">
          Aucune : l&apos;exigence s&apos;applique à toutes les demandes.
        </p>
      )}
      {readOnly &&
        entries.map(([key, v]) => (
          <p key={key} className="text-sm text-gray-800">
            Quand « {key} » vaut {valuesOf(v).map(String).join(" ou ")}
          </p>
        ))}
      {!readOnly &&
        entries.map(([key, v]) => (
          <div key={key} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <ChipsField
                label={`Quand « ${key} » vaut`}
                description="L'une de ces valeurs."
                values={valuesOf(v).map(String)}
                onChange={(texts) => {
                  update(key, texts);
                }}
              />
            </div>
            <IconButton
              label={`Retirer la condition ${key}`}
              className="mt-6"
              onClick={() => {
                onChange(Object.fromEntries(Object.entries(when).filter(([k]) => k !== key)));
              }}
            >
              <CloseIcon className="size-4" />
            </IconButton>
          </div>
        ))}
      {!readOnly && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1 sm:max-w-sm">
              <TextField
                label="Nouvelle condition sur le champ"
                list={suggestionsId}
                autoComplete="off"
                value={field}
                onChange={(e) => {
                  setField(e.currentTarget.value.replace(/[^A-Za-z0-9]/g, ""));
                }}
              />
            </div>
            <Button
              variant="secondary"
              disabled={!/^[a-zA-Z][a-zA-Z0-9]{0,31}$/.test(field) || field in when}
              onClick={() => {
                onChange({ ...when, [field]: [] as Scalar[] });
                setField("");
              }}
            >
              <AddIcon className="size-4" />
              Ajouter la condition
            </Button>
          </div>
          <p className="text-sm text-gray-600">
            Un champ du contexte transmis par le parcours, par exemple segment. La liste propose les
            champs déjà employés dans les jeux d&apos;exigences.
          </p>
          <datalist id={suggestionsId}>
            {known
              .filter((k) => !(k in when))
              .map((k) => (
                <option key={k} value={k} />
              ))}
          </datalist>
        </div>
      )}
    </div>
  );
}

function useContextFields(): string[] {
  const sets = useRequirementSets();
  const fields = new Set<string>();
  for (const set of (sets.data ?? []) as { definition?: Definition }[]) {
    for (const r of set.definition?.requirements ?? []) {
      for (const key of Object.keys(r.when ?? {})) fields.add(key);
    }
  }
  return [...fields].sort();
}
