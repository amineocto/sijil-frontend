import {
  partyLabel,
  STATE_COLORS,
  STATE_LABELS,
  type CompletenessResult,
  type CompletenessState,
} from "@/shared/completeness/completeness";
import { formatDate } from "@/shared/labels";
import { Heading, Notice, Panel, Tag } from "@/shared/ui";
import { DataTable } from "@/shared/ui/page";
import { typeLabel } from "@/shared/documentTypes";
import { useTypeIndex } from "@/shared/typeIndex";
import { useRequirementSets } from "@/shared/requirementSets";

function StateTag({ state }: { state: CompletenessState }) {
  return <Tag variant={STATE_COLORS[state]}>{STATE_LABELS[state]}</Tag>;
}

export function CompletenessResultView({ result }: { result: CompletenessResult }) {
  const types = useTypeIndex();
  const sets = useRequirementSets();
  const setLabel =
    sets.data?.find((s) => s.code === result.requirementSet)?.definition.label ??
    result.requirementSet;
  const named = (code: string) => typeLabel(code, types);
  const rows = result.requirements.flatMap((r) =>
    r.parties.map((p, i) => ({
      key: `${r.id}-${String(i)}`,
      requirement: r.label ?? r.id,
      party: p.party,
      state: p.state,
      kept:
        p.candidates.length === 0
          ? "—"
          : p.candidates
              .map(
                (c) =>
                  `${named(c.type)} (${c.expiresAt ? formatDate(c.expiresAt) : "sans échéance"})`,
              )
              .join(", "),
    })),
  );
  return (
    <Panel className="flex flex-col gap-4" aria-live="polite">
      <p className="font-semibold text-gray-900">
        {result.complete ? "Dossier complet" : "Dossier incomplet"} — jeu « {setLabel} »
        {result.version > 0 ? ` (version ${String(result.version)})` : " (simulation)"}, au{" "}
        {formatDate(result.evaluationDate)}
      </p>
      {result.partial && (
        <Notice tone="warning" title="Résultat partiel">
          Une source n'a pas répondu : le résultat n'est pas complet.
        </Notice>
      )}
      {result.hiddenByAccessPolicy > 0 && (
        <Notice title="Types non consultables">
          {String(result.hiddenByAccessPolicy)} type(s) exigé(s) ne sont pas consultables avec vos
          droits : ils ne comptent pas.
        </Notice>
      )}
      <DataTable
        label="État des exigences"
        rows={rows}
        rowKey={(row) => row.key}
        columns={[
          { header: "Exigence", cell: (row) => row.requirement },
          { header: "Partie", cell: (row) => partyLabel(row.party) },
          { header: "État", cell: (row) => <StateTag state={row.state} /> },
          { header: "Documents retenus", cell: (row) => row.kept },
        ]}
        mobile={(row) => (
          <div className="flex flex-col gap-1 text-sm text-gray-900">
            <span className="flex flex-wrap items-center gap-2 font-semibold">
              {row.requirement} <StateTag state={row.state} />
            </span>
            <span className="text-gray-700">{partyLabel(row.party)}</span>
            <span className="text-gray-700">Retenus : {row.kept}</span>
          </div>
        )}
      />
      <Heading level={3}>Pièces à demander</Heading>
      {result.toRequest.length === 0 ? (
        <p className="text-sm text-gray-900">Aucune pièce à demander.</p>
      ) : (
        <ul aria-label="Pièces à demander" className="list-disc ps-5 text-sm text-gray-900">
          {result.toRequest.map((t, i) => (
            <li key={`${t.requirementId}-${String(i)}`}>
              {t.anyOf.map(named).join(" ou ")} — {partyLabel(t.party)} ({STATE_LABELS[t.state]})
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
