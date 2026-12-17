import type { Criterion } from "@/shared/completeness/completeness";
import { Button, TextField } from "@/shared/ui";

export function CriteriaFields({
  criteria,
  problems,
  onChange,
}: {
  criteria: Criterion[];
  problems: (string | undefined)[];
  onChange: (criteria: Criterion[]) => void;
}) {
  const update = (index: number, change: Partial<Criterion>) => {
    onChange(criteria.map((c, i) => (i === index ? { ...c, ...change } : c)));
  };
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1 text-sm font-medium text-gray-700">Contexte du dossier</legend>
      <p className="text-sm text-gray-600">
        Les critères qui conditionnent certaines pièces, par exemple le segment du client.
      </p>
      {criteria.map((criterion, index) => {
        const n = String(index + 1);
        return (
          <div key={index} className="grid items-start gap-3 md:grid-cols-[1fr_1fr_auto]">
            <TextField
              label={`Critère ${n}`}
              required
              value={criterion.name}
              maxLength={32}
              error={problems[index]}
              onChange={(e) => {
                update(index, { name: e.currentTarget.value });
              }}
            />
            <TextField
              label={`Valeur du critère ${n}`}
              required
              value={criterion.value}
              onChange={(e) => {
                update(index, { value: e.currentTarget.value });
              }}
            />
            <Button
              variant="ghost"
              className="md:mt-6"
              onClick={() => {
                onChange(criteria.filter((_, i) => i !== index));
              }}
            >
              Retirer le critère {n}
            </Button>
          </div>
        );
      })}
      <div>
        <Button
          variant="ghost"
          disabled={criteria.length >= 20}
          onClick={() => {
            onChange([...criteria, { name: "", value: "" }]);
          }}
        >
          Ajouter un critère
        </Button>
      </div>
    </fieldset>
  );
}
