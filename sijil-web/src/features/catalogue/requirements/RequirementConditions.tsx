import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChipsField } from "@/features/catalogue/draft-editor/rubrics/controls";
import { api, call } from "@/shared/api";
import { Button, TextField } from "@/shared/ui";
import { AddIcon } from "@/shared/ui/icons";
import type { Definition, Scalar } from "@/features/catalogue/requirements/requirementSet";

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
          <ChipsField
            key={key}
            label={`Quand « ${key} » vaut`}
            description="L'une de ces valeurs ; retirez-les toutes pour supprimer la condition."
            values={valuesOf(v).map(String)}
            onChange={(texts) => {
              update(key, texts);
            }}
          />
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
  const sets = useQuery({
    queryKey: ["requirement-sets"],
    queryFn: () => call(api.GET("/api/requirement-sets", {})),
  });
  const fields = new Set<string>();
  for (const set of (sets.data ?? []) as { definition?: Definition }[]) {
    for (const r of set.definition?.requirements ?? []) {
      for (const key of Object.keys(r.when ?? {})) fields.add(key);
    }
  }
  return [...fields].sort();
}
