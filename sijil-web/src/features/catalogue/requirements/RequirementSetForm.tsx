import { Button, TextField } from "@/shared/ui";
import { AddIcon } from "@/shared/ui/icons";
import { RequirementCard } from "@/features/catalogue/requirements/RequirementCard";
import {
  NEW_REQUIREMENT,
  problemsOf,
  type Definition,
  type Requirement,
} from "@/features/catalogue/requirements/requirementSet";

/**
 * Formulaire d'un jeu d'exigences (L7-04) : une carte par pièce attendue, sans JSON. En lecture
 * seule, les mêmes champs sont désactivés.
 */
export function RequirementSetForm({
  value,
  onChange,
  readOnly,
  showErrors,
}: {
  value: Definition;
  onChange: (next: Definition) => void;
  readOnly: boolean;
  showErrors: boolean;
}) {
  const problems = showErrors ? problemsOf(value) : {};
  const setRequirement = (i: number, next: Requirement) => {
    onChange({ ...value, requirements: value.requirements.map((r, j) => (j === i ? next : r)) });
  };
  return (
    <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
      <TextField
        label="Libellé du jeu"
        description="Par exemple « Ouverture de compte particulier »."
        required
        value={value.label}
        error={problems["label"]}
        onChange={(e) => {
          onChange({ ...value, label: e.currentTarget.value });
        }}
      />
      {value.requirements.map((r, i) => (
        <RequirementCard
          // L'ordre ne change qu'à la suppression : l'index suffit à garder la saisie en cours.
          key={i}
          index={i}
          requirement={r}
          problems={problems}
          readOnly={readOnly}
          onChange={(next) => {
            setRequirement(i, next);
          }}
          onRemove={() => {
            onChange({ ...value, requirements: value.requirements.filter((_, j) => j !== i) });
          }}
        />
      ))}
      {problems["requirements"] && (
        <p className="text-sm text-red-700" role="alert">
          {problems["requirements"]}
        </p>
      )}
      {!readOnly && (
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              onChange({ ...value, requirements: [...value.requirements, NEW_REQUIREMENT] });
            }}
          >
            <AddIcon className="size-4" />
            Ajouter une exigence
          </Button>
        </div>
      )}
    </fieldset>
  );
}
