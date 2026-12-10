import { CheckboxGroup, Switch } from "@/shared/ui/choices";
import { PeriodField } from "@/shared/ui/PeriodField";
import { useTypeIndex } from "@/features/folder/typeIndex";
import { PARTY_ROLE_LABELS, PARTY_TYPE_LABELS } from "@/shared/labels";
import { Button, Heading, SelectField, TextField } from "@/shared/ui";
import { ChevronIcon, DeleteIcon } from "@/shared/ui/icons";
import { AcceptedTypes } from "@/features/catalogue/requirements/AcceptedTypes";
import { Conditions } from "@/features/catalogue/requirements/RequirementConditions";
import {
  ASSURANCE_LABELS,
  idOf,
  type Requirement,
  type Scalar,
} from "@/features/catalogue/requirements/requirementSet";

const COUNT_THE_SCHEMA_ASSUMES_WHEN_ABSENT = 1;

type PartyScope = "ALL" | "ROLES" | "LEVEL";

export function RequirementCard({
  index,
  requirement: r,
  problems,
  readOnly,
  expanded,
  onToggle,
  onChange,
  onRemove,
}: {
  index: number;
  requirement: Requirement;
  problems: Record<string, string>;
  readOnly: boolean;
  expanded: boolean;
  onToggle: () => void;
  onChange: (next: Requirement) => void;
  onRemove: () => void;
}) {
  const types = useTypeIndex();
  const n = String(index);
  const title = r.label?.trim() || `Exigence ${String(index + 1)}`;
  const setFieldsDroppingUndefinedOnes = (patch: {
    [K in keyof Requirement]?: Requirement[K] | undefined;
  }) => {
    const next = Object.fromEntries(
      Object.entries({ ...r, ...patch }).filter(([, v]) => v !== undefined),
    );
    onChange(next as Requirement);
  };
  const scope: PartyScope = r.for?.roles ? "ROLES" : r.for?.level ? "LEVEL" : "ALL";
  const byPeriod = r.freshness !== "VALID_ON_DATE";
  const summary = `Accepte : ${r.anyOf.map((code) => types[code]?.label ?? code).join(" ou ") || "aucun type"}${r.count ? ` · ${String(r.count)} pièces` : ""}`;

  return (
    <section
      aria-label={title}
      className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? "Replier" : "Déplier"} ${title}`}
          onClick={onToggle}
          className="flex min-w-0 cursor-pointer items-center gap-2 rounded text-start focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:outline-none"
        >
          <ChevronIcon
            className={`size-4 shrink-0 text-gray-500 transition-transform ${expanded ? "-rotate-90" : "rotate-180"}`}
          />
          <Heading level={4}>{title}</Heading>
        </button>
        {!readOnly && (
          <Button variant="ghost" size="sm" aria-label={`Supprimer ${title}`} onClick={onRemove}>
            <DeleteIcon className="size-4" />
            Supprimer
          </Button>
        )}
      </div>
      {!expanded && <p className="text-sm text-gray-600">{summary}</p>}
      {expanded && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Libellé"
              description="Ce que le parcours attend, par exemple « Pièce d'identité valide »."
              value={r.label ?? ""}
              onChange={(e) => {
                const label = e.currentTarget.value;
                const idStillFollowsTheLabel = r.id === "" || r.id === idOf(r.label ?? "");
                setFieldsDroppingUndefinedOnes({
                  label: label || undefined,
                  id: idStillFollowsTheLabel ? idOf(label) : r.id,
                });
              }}
            />
            <TextField
              label="Identifiant"
              description="Rempli depuis le libellé ; il nomme l'exigence dans les résultats."
              required
              value={r.id}
              error={problems[`${n}.id`]}
              onChange={(e) => {
                setFieldsDroppingUndefinedOnes({ id: e.currentTarget.value.toLowerCase() });
              }}
            />
          </div>
          <AcceptedTypes
            accepted={r.anyOf}
            types={types}
            readOnly={readOnly}
            error={problems[`${n}.anyOf`]}
            onChange={(anyOf) => {
              setFieldsDroppingUndefinedOnes({ anyOf });
            }}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Nombre de pièces"
              description="De 1 à 12, par exemple 3 bulletins de salaire."
              type="number"
              min={1}
              max={12}
              placeholder="1"
              value={r.count === undefined ? "" : String(r.count)}
              onChange={(e) => {
                const count = Number(e.currentTarget.value);
                setFieldsDroppingUndefinedOnes({
                  count: count > COUNT_THE_SCHEMA_ASSUMES_WHEN_ABSENT ? count : undefined,
                });
              }}
            />
            <SelectField
              label="Confiance minimale"
              options={[
                { value: "", label: "Aucune exigence" },
                ...Object.entries(ASSURANCE_LABELS).map(([value, label]) => ({ value, label })),
              ]}
              value={r.minAssurance ?? ""}
              onChange={(e) => {
                setFieldsDroppingUndefinedOnes({
                  minAssurance: e.currentTarget.value || undefined,
                });
              }}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField
              label="Parties concernées"
              options={[
                { value: "ALL", label: "Chaque partie de la demande" },
                { value: "ROLES", label: "Selon leur rôle" },
                { value: "LEVEL", label: "Selon le niveau du document" },
              ]}
              value={scope}
              onChange={(e) => {
                const next = e.currentTarget.value as PartyScope;
                setFieldsDroppingUndefinedOnes({
                  for:
                    next === "ROLES"
                      ? { roles: ["HOLDER"] }
                      : next === "LEVEL"
                        ? { level: "CUSTOMER" }
                        : undefined,
                });
              }}
            />
            {scope === "LEVEL" && (
              <SelectField
                label="Niveau"
                options={Object.entries(PARTY_TYPE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
                value={r.for?.level ?? "CUSTOMER"}
                onChange={(e) => {
                  setFieldsDroppingUndefinedOnes({ for: { level: e.currentTarget.value } });
                }}
              />
            )}
          </div>
          {scope === "ROLES" && (
            <CheckboxGroup
              legend="Rôles"
              options={Object.entries(PARTY_ROLE_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
              values={r.for?.roles ?? []}
              onChange={(roles) => {
                setFieldsDroppingUndefinedOnes({ for: { roles } });
              }}
            />
          )}
          {problems[`${n}.for`] && (
            <p className="text-sm text-red-700" role="alert">
              {problems[`${n}.for`]}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField
              label="Fraîcheur"
              options={[
                { value: "VALID_ON_DATE", label: "Non expirée à la date de l'évaluation" },
                { value: "PERIOD", label: "Datée de moins de…" },
              ]}
              value={byPeriod ? "PERIOD" : "VALID_ON_DATE"}
              onChange={(e) => {
                setFieldsDroppingUndefinedOnes({
                  freshness: e.currentTarget.value === "PERIOD" ? "P3M" : "VALID_ON_DATE",
                });
              }}
            />
            {byPeriod && (
              <PeriodField
                label="Ancienneté maximale"
                description="À compter de la date du document."
                required
                value={r.freshness}
                onChange={(freshness) => {
                  setFieldsDroppingUndefinedOnes({ freshness: freshness ?? "P3M" });
                }}
              />
            )}
          </div>
          <Switch
            label="Une pièce déjà connue de la banque compte"
            description="Sinon, seule une pièce collectée dans ce dossier satisfait l'exigence."
            checked={r.reusable !== false}
            onChange={(reusable) => {
              setFieldsDroppingUndefinedOnes({ reusable: reusable ? undefined : false });
            }}
          />
          <Conditions
            readOnly={readOnly}
            when={(r.when ?? {}) as Record<string, Scalar | Scalar[]>}
            onChange={(when) => {
              setFieldsDroppingUndefinedOnes({ when: Object.keys(when).length ? when : undefined });
            }}
          />
        </>
      )}
    </section>
  );
}
