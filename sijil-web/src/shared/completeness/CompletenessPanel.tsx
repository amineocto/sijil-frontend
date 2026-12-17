import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { EvaluationForm } from "@/shared/completeness/EvaluationForm";
import { CompletenessResultView } from "@/shared/completeness/CompletenessResultView";
import { evaluate } from "@/shared/completeness/completeness";
import { useRequirementSetChoice } from "@/shared/completeness/requirementSetChoice";
import { Panel } from "@/shared/ui";
import { MutationError } from "@/shared/MutationError";
import { RequirementSetSelect } from "@/shared/completeness/RequirementSetSelect";

export function CompletenessPanel() {
  const choice = useRequirementSetChoice();
  const [missingSet, setMissingSet] = useState(false);
  const run = useMutation({ mutationFn: evaluate });

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <Panel className="flex flex-col gap-4">
        <RequirementSetSelect
          choice={choice}
          description="Le dernier jeu choisi est repris à la prochaine visite."
          missing={missingSet}
          required
          showCode
          onChoose={(code) => {
            setMissingSet(false);
            choice.choose(code);
          }}
        />
        <EvaluationForm
          submitLabel="Évaluer la complétude"
          pending={run.isPending}
          onSubmit={(evaluation) => {
            setMissingSet(!choice.code);
            if (choice.code) run.mutate({ requirementSet: choice.code, ...evaluation });
          }}
        />
      </Panel>
      <MutationError error={run.error} title="Évaluation impossible" />
      {run.data && <CompletenessResultView result={run.data} />}
    </div>
  );
}
