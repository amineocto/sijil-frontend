import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CompletenessResultView } from "@/features/completeness/CompletenessResultView";
import {
  evaluate,
  STATE_LABELS,
  type CompletenessResult,
} from "@/features/completeness/completeness";
import { useRequirementSetChoice } from "@/features/completeness/requirementSetChoice";
import { isApiError } from "@/shared/api";
import type { PartyType } from "@/shared/types";
import { Button, Heading, Notice, Panel, ProgressBar, SelectField } from "@/shared/ui";

/** Pièces satisfaites sur pièces exigées (hors exigences non applicables). */
export function score(result: CompletenessResult): { satisfied: number; total: number } {
  const states = result.requirements.flatMap((r) => r.parties.map((p) => p.state));
  const applicable = states.filter((s) => s !== "NOT_APPLICABLE");
  return {
    satisfied: applicable.filter((s) => s === "SATISFIED").length,
    total: applicable.length,
  };
}

/**
 * Complétude du dossier : un jeu d'exigences publié, évalué pour la partie du dossier (titulaire),
 * en jauge, avec les pièces qui manquent et le détail à la demande.
 */
export function FolderCompleteness({
  partyType,
  partyId,
}: {
  partyType: PartyType;
  partyId: string;
}) {
  const { pending, published, code, choose } = useRequirementSetChoice();
  const [detail, setDetail] = useState(false);
  const run = useMutation({ mutationFn: evaluate });
  const { mutate } = run;
  useEffect(() => {
    if (!code) return;
    mutate({
      requirementSet: code,
      parties: [{ kind: partyType, externalId: partyId, role: "HOLDER" }],
    });
  }, [code, partyType, partyId, mutate]);
  const result = run.data;
  const missing =
    result?.requirements.flatMap((r) =>
      r.parties
        .filter((p) => p.state !== "SATISFIED" && p.state !== "NOT_APPLICABLE")
        .map((p) => `${r.label ?? r.id} (${STATE_LABELS[p.state].toLowerCase()})`),
    ) ?? [];
  const progress = result ? score(result) : null;

  return (
    <section aria-label="Complétude du dossier">
      <Panel className="flex flex-col gap-4">
        <Heading level={3}>Complétude du dossier</Heading>
        <div className="max-w-md">
          <SelectField
            label="Jeu d'exigences"
            description="Le dossier est vérifié dès qu'un jeu est choisi ; le dernier choix est retenu."
            {...(pending ? { placeholder: "Chargement…" } : {})}
            {...(!pending && published.length === 0 ? { placeholder: "Aucun jeu publié" } : {})}
            options={published.map((s) => ({ value: s.code, label: s.definition.label }))}
            value={code ?? ""}
            onChange={(e) => {
              if (!e.currentTarget.value) return;
              setDetail(false);
              choose(e.currentTarget.value);
            }}
          />
        </div>
        {run.isPending && <p className="text-sm text-gray-600">Vérification…</p>}
        {run.error && (
          <Notice tone="danger" title="Vérification impossible">
            {isApiError(run.error) ? run.error.message : "Une erreur inattendue est survenue."}
          </Notice>
        )}
        {result && progress && (
          <div className="flex flex-col gap-3" aria-live="polite">
            <ProgressBar
              value={progress.total === 0 ? 100 : (progress.satisfied / progress.total) * 100}
              label={`${String(progress.satisfied)} pièce(s) sur ${String(progress.total)}`}
            />
            <p
              className={`text-sm font-semibold ${result.complete ? "text-green-700" : "text-red-700"}`}
            >
              {result.complete ? "Dossier complet" : "Dossier incomplet"}
            </p>
            {missing.length > 0 && (
              <ul className="list-disc ps-5 text-sm text-gray-800">
                {missing.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
            {result.partial && (
              <Notice tone="warning" title="Résultat partiel">
                Une source n&apos;a pas répondu : le résultat n&apos;est pas complet.
              </Notice>
            )}
            <div>
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={detail}
                onClick={() => {
                  setDetail(!detail);
                }}
              >
                {detail ? "Masquer le détail" : "Voir le détail"}
              </Button>
            </div>
            {detail && <CompletenessResultView result={result} />}
          </div>
        )}
      </Panel>
    </section>
  );
}
