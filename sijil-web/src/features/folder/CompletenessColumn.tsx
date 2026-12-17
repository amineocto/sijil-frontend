import { useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useFolderInvalidations } from "@/features/folder/useFolderInvalidations";
import {
  evaluate,
  exclusionLabel,
  folderProgress,
  requirementMet,
  type CompletenessRequirement,
} from "@/shared/completeness/completeness";
import { useRequirementSetChoice } from "@/shared/completeness/requirementSetChoice";
import { RequirementSetSelect } from "@/shared/completeness/RequirementSetSelect";
import { typeLabel } from "@/shared/documentTypes";
import { MutationError } from "@/shared/MutationError";
import { useTypeIndex } from "@/shared/typeIndex";
import type { PartyType } from "@/shared/types";
import { Button, Heading, Notice, Panel, ProgressBar, Tag } from "@/shared/ui";

const VERDICT_TEXT = {
  complete: "Dossier complet",
  unconfirmed: "Complétude non confirmée",
  incomplete: "Dossier incomplet",
};
const VERDICT_TONE = {
  complete: "text-green-700",
  unconfirmed: "text-amber-700",
  incomplete: "text-red-700",
};

export function CompletenessColumn({
  partyType,
  partyId,
  onOpen,
}: {
  partyType: PartyType;
  partyId: string;
  onOpen: (sijilId: string) => void;
}) {
  const choice = useRequirementSetChoice();
  const { code } = choice;
  const run = useMutation({ mutationFn: evaluate });
  const { mutate } = run;
  const check = () => {
    if (!code) return;
    mutate({ requirementSet: code, parties: [{ kind: partyType, id: partyId, role: "HOLDER" }] });
  };
  useEffect(check, [code, partyType, partyId, mutate]);
  useFolderInvalidations(check);
  const result = run.data;
  const progress = result ? folderProgress(result) : null;
  const verdict = !progress?.complete ? "incomplete" : result?.partial ? "unconfirmed" : "complete";

  return (
    <section aria-label="Complétude du dossier">
      <Panel className="flex flex-col gap-4">
        <Heading level={3}>Complétude du dossier</Heading>
        <RequirementSetSelect
          choice={choice}
          description="Le dernier jeu choisi est retenu."
          onChoose={choice.choose}
        />
        {run.isPending && <p className="text-sm text-gray-600">Vérification…</p>}
        {run.error && (
          <MutationError error={run.error} title="Vérification impossible">
            <Button variant="secondary" size="sm" onClick={check}>
              Réessayer
            </Button>
          </MutationError>
        )}
        {result && progress && (
          <div className="flex flex-col gap-3" aria-live="polite">
            {progress.total === 0 ? (
              <p className="text-sm text-gray-700">Rien à vérifier depuis la fiche client</p>
            ) : (
              <>
                <ProgressBar
                  value={(progress.satisfied / progress.total) * 100}
                  label={`${String(progress.satisfied)} exigence(s) réunie(s) sur ${String(progress.total)}`}
                />
                <p className="flex items-center justify-between text-sm font-semibold">
                  <span className={VERDICT_TONE[verdict]}>{VERDICT_TEXT[verdict]}</span>
                  <span className="text-gray-700">{`${String(progress.satisfied)} sur ${String(progress.total)}`}</span>
                </p>
                <ul className="flex flex-col gap-3">
                  {progress.checked.map((r) => (
                    <RequirementItem key={r.id} requirement={r} onOpen={onOpen} />
                  ))}
                </ul>
              </>
            )}
            {result.hiddenByAccessPolicy > 0 && (
              <Notice title="Pièces non consultables">
                {`${String(result.hiddenByAccessPolicy)} types de pièces que vous ne pouvez pas voir`}
              </Notice>
            )}
            {result.partial && (
              <Notice tone="warning" title="Résultat partiel">
                Une source n&apos;a pas répondu : le résultat n&apos;est pas complet.
              </Notice>
            )}
            {progress.perFolder.length > 0 && (
              <div className="flex flex-col gap-1">
                <Heading level={4}>À fournir pour chaque nouveau dossier</Heading>
                <ul
                  aria-label="À fournir pour chaque nouveau dossier"
                  className="list-disc ps-5 text-sm text-gray-800"
                >
                  {progress.perFolder.map((r) => (
                    <li key={r.id}>{r.label ?? r.id}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Panel>
    </section>
  );
}

function RequirementItem({
  requirement,
  onOpen,
}: {
  requirement: CompletenessRequirement;
  onOpen: (sijilId: string) => void;
}) {
  const types = useTypeIndex();
  const met = requirementMet(requirement);
  const label = requirement.label ?? requirement.id;
  const excluded = requirement.parties.flatMap((p) => p.excluded);
  return (
    <li aria-label={label} className="flex flex-col gap-1 text-sm">
      <span className="flex items-center gap-2 font-semibold text-gray-900">
        {label} <Tag variant={met ? "success" : "danger"}>{met ? "Réunie" : "Non réunie"}</Tag>
      </span>
      {!met && excluded.length > 0 && (
        <ul className="flex flex-col gap-0.5 ps-3 text-gray-700">
          {excluded.map((e) => {
            const name = typeLabel(e.candidate.type, types);
            const sijilId = e.candidate.sijilId;
            return (
              <li key={e.candidate.id}>
                {sijilId ? (
                  <button
                    type="button"
                    className="text-left text-orange-700 hover:underline"
                    onClick={() => {
                      onOpen(sijilId);
                    }}
                  >
                    {name}
                  </button>
                ) : (
                  <span>{name}</span>
                )}{" "}
                : {exclusionLabel(e)}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
