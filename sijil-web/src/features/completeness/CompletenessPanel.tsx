import { useMutation } from "@tanstack/react-query";
import { EvaluationForm } from "@/features/completeness/EvaluationForm";
import { CompletenessResultView } from "@/features/completeness/CompletenessResultView";
import { evaluate } from "@/features/completeness/completeness";
import { useRequirementSetChoice } from "@/features/completeness/requirementSetChoice";
import { isApiError } from "@/shared/api";
import { Notice, Panel, SelectField } from "@/shared/ui";

/** Panneau « Complétude » (L7-05) : un jeu d'exigences publié évalué pour les parties d'un dossier. */
export function CompletenessPanel() {
  const { pending, published, code, choose } = useRequirementSetChoice();
  const run = useMutation({ mutationFn: evaluate });

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <Panel className="flex flex-col gap-4">
        <SelectField
          label="Jeu d'exigences"
          description="Le dernier jeu choisi est repris à la prochaine visite."
          {...(pending ? { placeholder: "Chargement…" } : {})}
          {...(!pending && published.length === 0 ? { placeholder: "Aucun jeu publié" } : {})}
          options={published.map((s) => ({
            value: s.code,
            label: `${s.definition.label} (${s.code})`,
          }))}
          value={code ?? ""}
          onChange={(e) => {
            if (e.currentTarget.value) choose(e.currentTarget.value);
          }}
        />
        <EvaluationForm
          submitLabel="Évaluer la complétude"
          pending={run.isPending}
          onSubmit={(evaluation) => {
            if (code) run.mutate({ requirementSet: code, ...evaluation });
          }}
        />
      </Panel>
      {!pending && !code && (
        <Notice role="status">Aucun jeu d&apos;exigences n&apos;est publié pour le moment.</Notice>
      )}
      {run.error && (
        <Notice tone="danger" title="Évaluation impossible">
          {isApiError(run.error) ? run.error.message : "Une erreur inattendue est survenue."}
        </Notice>
      )}
      {run.data && <CompletenessResultView result={run.data} />}
    </div>
  );
}
