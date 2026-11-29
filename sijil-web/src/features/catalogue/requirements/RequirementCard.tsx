import { useState } from "react";
import {
  CheckboxGroup,
  PeriodField,
  Switch,
} from "@/features/catalogue/draft-editor/rubrics/controls";
import { useTypeIndex } from "@/features/dossier/typeIndex";
import { PARTY_ROLE_LABELS, PARTY_TYPE_LABELS } from "@/shared/labels";
import { Button, Heading, SelectField, Tag, TextField } from "@/shared/ui";
import { DeleteIcon } from "@/shared/ui/icons";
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
  onChange,
  onRemove,
}: {
  index: number;
  requirement: Requirement;
  problems: Record<string, string>;
  readOnly: boolean;
  onChange: (next: Requirement) => void;
  onRemove: () => void;
}) {
  const types = useTypeIndex();
  const [pick, setPick] = useState("");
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
  const available = Object.entries(types)
    .filter(([code]) => !r.anyOf.includes(code))
    .map(([code, t]) => ({ value: code, label: `${t.label ?? code} (${code})` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <section
      aria-label={title}
      className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <Heading level={4}>{title}</Heading>
        {!readOnly && (
          <Button variant="ghost" size="sm" aria-label={`Supprimer ${title}`} onClick={onRemove}>
            <DeleteIcon className="size-4" />
            Supprimer
          </Button>
        )}
      </div>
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
      <div className="flex flex-col gap-2">
        {readOnly ? (
          <p className="text-sm font-medium text-gray-700">Types de document acceptés</p>
        ) : (
          <SelectField
            label="Types de document acceptés"
            description="Un seul des types choisis suffit."
            placeholder={available.length ? "Ajouter un type" : "Aucun autre type"}
            options={available}
            value={pick}
            error={problems[`${n}.anyOf`]}
            onChange={(e) => {
              const code = e.currentTarget.value;
              if (code) setFieldsDroppingUndefinedOnes({ anyOf: [...r.anyOf, code] });
              setPick("");
            }}
          />
        )}
        {r.anyOf.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Types acceptés">
            {r.anyOf.map((code) => (
              <li key={code} className="flex items-center gap-1">
                <Tag variant="outline">{types[code]?.label ?? code}</Tag>
                {!readOnly && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Retirer ${types[code]?.label ?? code}`}
                    onClick={() => {
                      setFieldsDroppingUndefinedOnes({ anyOf: r.anyOf.filter((c) => c !== code) });
                    }}
                  >
                    Retirer
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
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
            setFieldsDroppingUndefinedOnes({ minAssurance: e.currentTarget.value || undefined });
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
                  ? { roles: ["TITULAIRE"] }
                  : next === "LEVEL"
                    ? { level: "CLIENT" }
                    : undefined,
            });
          }}
        />
        {scope === "LEVEL" && (
          <SelectField
            label="Niveau"
            options={Object.entries(PARTY_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
            value={r.for?.level ?? "CLIENT"}
            onChange={(e) => {
              setFieldsDroppingUndefinedOnes({ for: { level: e.currentTarget.value } });
            }}
          />
        )}
      </div>
      {scope === "ROLES" && (
        <CheckboxGroup
          legend="Rôles"
          options={Object.entries(PARTY_ROLE_LABELS).map(([value, label]) => ({ value, label }))}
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
    </section>
  );
}
